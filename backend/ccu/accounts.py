from datetime import timedelta
from django.contrib import auth
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.db import transaction
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.debug import sensitive_variables

from .errors import Problem
from .http import api
from .models import Attempt, AuditEvent, Student

User = get_user_model()


def session_info(request):
    u = request.user
    result = {'csrf':get_token(request),'role':None,'user':None,'login':None}
    if u.is_authenticated:
        result.update(role='admin' if u.is_staff else 'student',
                      user='admin' if u.is_staff else u.student.pk, login=u.username)
        if not u.is_staff:
            result['needsPassword'] = not u.has_usable_password()
    return result


@api()
def session(request):
    return session_info(request)


@transaction.atomic
def reserve(request, login):
    """Reserve before checking passwords to cover concurrent failed attempts."""
    now = timezone.now()
    expired = now - timedelta(minutes=5)
    Attempt.objects.filter(since__lt=expired).delete()
    keys = []
    for kind, value, limit in [('ip',request.META.get('REMOTE_ADDR',''),60),('account',login,8)]:
        key = salted_hmac(kind,value,algorithm='sha256').hexdigest()
        entry, _ = Attempt.objects.select_for_update().get_or_create(pk=key, defaults={'since':now})
        if entry.count >= limit:
            raise Problem('Слишком много попыток. Повторите вход через пять минут.',429,'throttled')
        entry.count += 1
        entry.save(update_fields=['count'])
        keys.append((key,entry.since))
    return keys


@transaction.atomic
def release(keys):
    from django.db.models import F
    for key, since in keys:
        Attempt.objects.filter(pk=key,since=since,count__gt=0).update(count=F('count')-1)


def valid_code(student):
    issued = student.code_issued_at
    return issued is not None and issued > timezone.now() - timedelta(days=7)


def credentials(request, username, secret, *, activation=False):
    error = 'Проверьте логин и код от администратора.' if activation else (
        'Проверьте логин и пароль.')
    if not isinstance(username,str) or not isinstance(secret,str) or len(username)>80 or len(secret)>128:
        raise Problem(error)
    username = username.strip().lower()
    keys = reserve(request,username)
    user = auth.authenticate(request, username=username, password=secret)
    student = getattr(user,'student',None)
    if (not user or (not user.is_staff and not student)
            or (activation and (user.is_staff or not student or not valid_code(student)))
            or (not activation and student and student.code_issued_at)):
        raise Problem(error,401,'credentials')
    release(keys)
    return user


@api('POST')
@sensitive_variables()
def login(request, data):
    user = credentials(request,data.get('login'),data.get('password'))
    auth.login(request,user)
    return session_info(request)


@api('POST')
@sensitive_variables()
def activate(request,data):
    if set(data) != {'login','code'}:
        raise Problem('Проверьте данные формы.')
    code = data['code']
    account = credentials(request,data['login'],code,activation=True)
    # Consume the code exactly once under the same locks as reset and deletion.
    with transaction.atomic():
        student = Student.objects.select_for_update().filter(user_id=account.pk).first()
        user = User.objects.select_for_update().filter(pk=account.pk,is_active=True,is_staff=False).first()
        if (not user or not student or not valid_code(student)
                or user.password != account.password or user.username != account.username):
            raise Problem('Проверьте логин и код от администратора.',401,'credentials')
        user.set_unusable_password()
        user.save(update_fields=['password'])
        student.code_issued_at = None
        student.save(update_fields=['code_issued_at'])
        AuditEvent.objects.create(actor=user,action='student.activated',target=str(user.pk))
        auth.login(request,user,backend=account.backend)
        # Only this server-side session may set the initial password. Never store the code.
        request.session['first_code_digest'] = code_digest(code)
    return session_info(request)


def code_digest(code):
    return salted_hmac('ccu.first-login',code,algorithm='sha256').hexdigest()


@api('POST','any')
def logout(request,data):
    auth.logout(request)
    return session_info(request)


@api('POST','any')
@sensitive_variables()
def password(request,data):
    current, new = data.get('current'),data.get('password')
    first = not request.user.is_staff and not request.user.has_usable_password()
    if first:
        digest = request.session.get('first_code_digest')
        if not digest:
            raise Problem('Войдите в аккаунт.',401,'login')
        if set(data) != {'password'}:
            raise Problem('Проверьте данные формы.')
        if isinstance(new,str) and constant_time_compare(digest,code_digest(new)):
            raise Problem('Пароль должен отличаться от кода для входа.')
    else:
        if not isinstance(current,str) or len(current)>128:
            raise Problem('Текущий пароль неверен.')
        keys = reserve(request,request.user.username)
        if not request.user.check_password(current):
            raise Problem('Текущий пароль неверен.')
        release(keys)
    user = replace_password(request.user,current,new)
    request.session.pop('first_code_digest',None)
    request.user = user
    auth.update_session_auth_hash(request,user)
    return session_info(request)


@sensitive_variables()
def replace_password(account,current,new):
    if not isinstance(new,str) or not 12<=len(new)<=128:
        raise Problem('Введите пароль длиной от 12 до 128 символов.')
    if current == new or not new.strip():
        raise Problem('Новый пароль должен отличаться от текущего.')
    try:
        password_validation.validate_password(new,account)
    except ValidationError:
        raise Problem('Выберите более сложный пароль.') from None
    # Hash outside the transaction. Recheck under the same locks as reset/delete.
    old_hash = account.password
    account.set_password(new)
    with transaction.atomic():
        user = User.objects.select_for_update().filter(pk=account.pk,is_active=True).first()
        if not user or user.password != old_hash:
            raise Problem('Войдите в аккаунт.',401,'login')
        user.password = account.password
        user.save(update_fields=['password'])
        AuditEvent.objects.create(actor=user,action='password.changed',target=str(user.pk))
    return user
