import re
import secrets
import unicodedata
import uuid
from django.contrib.auth import get_user_model
from django.db import transaction,connection
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.http import content_disposition_header

from .content import (apply_portfolio, apply_catalogue, serialize, public_asset,
                      active_banner_asset, usage)
from .errors import Problem
from .http import api
from .models import Group, Student, Material, Catalog, Asset, AuditEvent
from .programs import PROGRAMS

User = get_user_model()


def check_version(data, field, revision):
    if type(data.get(field)) is not int or data[field] != revision:
        raise Problem('Данные изменились в другой вкладке. Обновите страницу перед повторным сохранением.',409,'stale')


def text(value, limit=64, minimum=1):
    if isinstance(value,str):
        clean = ' '.join(unicodedata.normalize('NFC',value).split())
        if minimum <= len(clean) <= limit and clean.isprintable():
            return clean
    raise Problem('Проверьте данные формы.')


def student_record(s):
    return {'id':s.pk,'groupId':s.group_id,'name':s.name,'login':s.user.username,'demo':False}


def group_record(g):
    return {'id':g.pk,'name':g.name,'programCode':g.program_code,'course':g.course}


def snapshot(catalog, student=None, public=False, token=''):
    if not student:
        return {
            'role':'admin', 'user':'admin','person':None,'profile':None,'items':[],
            'share':None,'featuredId':'','revision':0,
            'catalogueRevision':catalog.revision,'directoryRevision':catalog.directory_revision,
            'types':catalog.types,'banners':catalog.banners,
            'groups':[group_record(g) for g in Group.objects.order_by('name')],
            'students':[student_record(s) for s in Student.objects.select_related('user').order_by('name','id')],
        }
    group = student.group
    person = {'name':student.name,'program':PROGRAMS[group.program_code],
              'programCode':group.program_code,'course':f'{group.course} курс'}
    result = serialize(student,catalog,public=public,token=token)
    result.update(user=student.pk,person=person,role='guest' if public else 'student')
    if not public:
        person['group'] = group.name
        result.update(share=student.share_token, revision=student.revision,
                      needsPassword=not student.user.has_usable_password(),
                      canRestoreAvatar=student.pk=='aliya',
                      directoryRevision=catalog.directory_revision,catalogueRevision=catalog.revision)
    return result


def event(request, action, target):
    AuditEvent.objects.create(actor=request.user,action=action,target=target)


@api()
def health(request):
    with connection.cursor() as cursor:
        cursor.execute('SELECT 1 FROM ccu_catalog LIMIT 1')
    return {'status':'ok','app':'ccu-portfolio'}


@api(role='any')
def state(request):
    catalog = Catalog.objects.get(pk=1)
    student = None if request.user.is_staff else get_object_or_404(
        Student.objects.select_related('group'),user=request.user)
    return snapshot(catalog,student)


@api(role='admin')
def preview(request, student_id):
    student = get_object_or_404(Student.objects.select_related('group'),pk=student_id)
    return snapshot(Catalog.objects.get(pk=1),student,public=True)


@api()
def shared(request,student_id,token):
    if len(token)!=43:
        raise Http404
    student = get_object_or_404(Student.objects.select_related('group'),pk=student_id,share_token=token)
    return snapshot(Catalog.objects.get(pk=1),student,public=True,token=token)


@api('POST','student')
@transaction.atomic
def portfolio(request,data):
    # Shared catalogue lock allows writes by different students at the same time.
    # Changing a group or a type requires an exclusive lock on the same row.
    with connection.cursor() as cursor:
        cursor.execute('SELECT id FROM ccu_catalog WHERE id=1 FOR SHARE')
    catalog = Catalog.objects.get(pk=1)
    check_version(data,'catalogueRevision',catalog.revision)
    check_version(data,'directoryRevision',catalog.directory_revision)
    student = get_object_or_404(Student.objects.select_for_update(),user=request.user)
    check_version(data,'revision',student.revision)
    changes = data.get('changes')
    if not isinstance(changes,dict) or not changes:
        raise Problem('Проверьте данные формы.')
    action = 'portfolio.updated'
    if 'share' in changes:
        enable = changes.pop('share')
        if enable is not None and enable is not True and not isinstance(enable,str):
            raise Problem('Проверьте данные формы.')
        student.share_token = secrets.token_urlsafe(32) if enable else None
        action = 'share.created' if enable else 'share.revoked'
    if changes or request.FILES:
        apply_portfolio(student,catalog,changes,request.FILES)
    student.revision += 1
    student.save()
    event(request,action,student.pk)
    return snapshot(catalog,student)


@api('POST','admin')
@transaction.atomic
def catalogue(request,data):
    catalog = Catalog.objects.select_for_update().get(pk=1)
    check_version(data,'catalogueRevision',catalog.revision)
    check_version(data,'directoryRevision',catalog.directory_revision)
    changes = data.get('changes')
    if not isinstance(changes,dict) or not changes:
        raise Problem('Проверьте данные формы.')
    apply_catalogue(catalog,changes)
    catalog.revision += 1
    catalog.save()
    event(request,'catalogue.updated','types' if 'types' in changes else 'banners')
    return snapshot(catalog)


@api(role='admin')
def fields(request,key):
    return {'fields':usage(key)}


def save_group(data,pk):
    if set(data) - {'id','directoryRevision','name','course','programCode'}:
        raise Problem('Проверьте данные формы.')
    name = text(data.get('name'),32)
    if Group.objects.exclude(pk=pk).filter(name__iexact=name).exists():
        raise Problem('Группа с таким названием уже есть.',409,'duplicate')
    course, code = data.get('course'),text(data.get('programCode'),8)
    if code not in PROGRAMS:
        raise Problem('Выберите специальность.')
    if type(course) is not int or not 1<=course<=4:
        raise Problem('Выберите курс.')
    group = get_object_or_404(Group,pk=pk) if pk else Group(id=str(uuid.uuid4()))
    group.name,group.program_code,group.course = name,code,course
    group.save()
    return group


def save_student(data,pk):
    if set(data) - {'id','directoryRevision','name','login','groupId'}:
        raise Problem('Проверьте данные формы.')
    name = text(data.get('name'),100,2)
    login = text(data.get('login'),40).lower()
    if not re.fullmatch('[a-z0-9][a-z0-9_.-]{2,39}',login):
        raise Problem('Проверьте длину и символы логина.')
    group = get_object_or_404(Group,pk=text(data.get('groupId')))
    student = get_object_or_404(Student,pk=pk) if pk else Student(id=str(uuid.uuid4()))
    if User.objects.filter(username=login).exclude(pk=student.user_id).exists():
        raise Problem('Этот логин уже занят.',409,'duplicate')
    user = student.user if pk else User()
    user.username = login
    code = None
    if not pk:
        code = secrets.token_urlsafe(16)
        user.set_password(code)
        student.code_issued_at = timezone.now()
    user.save()
    student.name,student.user,student.group = name,user,group
    student.save()
    return student,code


def delete_student(request, data, pk):
    if not pk or set(data) != {'id','directoryRevision','confirmation'}:
        raise Problem('Проверьте данные формы.')
    student = get_object_or_404(Student.objects.select_for_update(), pk=pk)
    user = get_object_or_404(User.objects.select_for_update(), pk=student.user_id,
                             is_staff=False, is_superuser=False)
    if request.user.pk == user.pk or data['confirmation'] != user.username:
        raise Problem('Логин не совпадает. Проверьте регистр и пробелы.')
    # Cascades remove all owned assets and materials. Group and shared banners stay.
    # Django resolves an existing session by immutable user PK on every request.
    student.delete()
    user.delete()
    event(request, 'student.deleted', pk)


@api('POST','admin')
@transaction.atomic
def directory(request,data,operation):
    catalog = Catalog.objects.select_for_update().get(pk=1)
    check_version(data,'directoryRevision',catalog.directory_revision)
    pk = text(data['id']) if 'id' in data else None
    response = {}
    if operation == 'groups':
        entry = save_group(data,pk)
        response['group'] = group_record(entry)
    elif operation == 'delete':
        delete_student(request,data,pk)
    else:
        if operation == 'reset':
            if set(data)!={'id','directoryRevision'}:
                raise Problem('Проверьте данные формы.')
            entry = get_object_or_404(Student.objects.select_for_update(),pk=pk)
            user = get_object_or_404(User.objects.select_for_update(),pk=entry.user_id,
                                     is_staff=False,is_superuser=False)
            entry.code_issued_at = timezone.now()
            entry.save(update_fields=['code_issued_at'])
            code = secrets.token_urlsafe(16)
            user.set_password(code)
            user.save(update_fields=['password'])
        else:
            entry,code = save_student(data,pk)
        response.update(student=student_record(entry),code=code)
    if operation != 'delete':
        action = 'password.reset' if operation=='reset' else operation+('.updated' if pk else '.created')
        event(request, action, entry.pk)
    catalog.directory_revision += 1
    catalog.save(update_fields=['directory_revision'])
    response['state'] = snapshot(catalog)
    return response


@api(role='admin')
def audit(request):
    return {'events':[
        {'time':a.time.isoformat(),'actor':a.actor.username if a.actor else None,'action':a.action,'target':a.target}
        for a in AuditEvent.objects.select_related('actor').order_by('-pk')[:100]
    ]}


@api()
def file(request,asset_id):
    asset = get_object_or_404(Asset.objects.defer('content').select_related('student'),pk=asset_id)
    catalog = Catalog.objects.get(pk=1)
    token = request.GET.get('share')
    if token is not None:
        author = Student.objects.filter(share_token=token).first() if len(token)==43 else None
        if not author or not (author.pk==asset.student_id or
                              (asset.purpose=='banner' and (author.profile or {}).get('theme')==asset.material_key)):
            raise Http404
        allowed = public_asset(asset,catalog)
    elif not request.user.is_authenticated:
        allowed = False
    elif request.user.is_staff:
        allowed = asset.purpose=='banner' or public_asset(asset,catalog)
    else:
        allowed = (asset.student_id and asset.student.user_id==request.user.pk) or active_banner_asset(asset,catalog)
    if not allowed:
        raise Http404
    response = HttpResponse(bytes(asset.content),content_type=asset.mime)
    response['Content-Disposition'] = content_disposition_header(asset.purpose=='file',asset.name)
    response['Content-Security-Policy'] = "default-src 'none'; sandbox"
    return response
