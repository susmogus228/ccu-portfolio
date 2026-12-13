import json
import logging
import re
from functools import wraps

from django.contrib import auth
from django.core.exceptions import RequestDataTooBig, TooManyFilesSent, TooManyFieldsSent
from django.http import JsonResponse, FileResponse, Http404
from django.http.multipartparser import MultiPartParserError
from django.conf import settings
from django.db import IntegrityError
from django.utils.cache import patch_cache_control

from .errors import Problem
from .models import Student


def error(message, status, code):
    return JsonResponse({'error':message,'code':code}, status=status)


def csrf_error(request, reason=''):
    return error('Обновите страницу и повторите действие.',403,'csrf')


def not_found(request, exception=None):
    return error('Страница не найдена',404,'missing')


def internal_error(request):
    return error('Ошибка сервера. Повторите попытку.',500,'server')


class Boundary:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.get_host()
        if request.method == 'POST':
            length = request.META.get('CONTENT_LENGTH','')
            limit = {'/api/portfolio':80*1024*1024, '/api/catalogue':40*1024*1024}.get(request.path,16*1024)
            if not length.isdigit() or len(length)>10 or int(length)>limit:
                return error('Уменьшите размер файлов и повторите сохранение.',413,'size')
        response = self.get_response(request)
        response['Content-Security-Policy'] = response.get('Content-Security-Policy') or (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; frame-src 'self' blob:; object-src 'none'; "
            "base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
        )
        response['Cross-Origin-Resource-Policy'] = 'same-origin'
        response['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'
        if request.path.startswith('/api/'):
            patch_cache_control(response, private=True, no_store=True)
        else:
            patch_cache_control(response, no_cache=True)
        return response


def static(request, path='index.html'):
    # Whitelist the compiled surface. Demo PDFs are imported into protected assets.
    if request.method not in ('GET','HEAD'):
        raise Http404
    if not re.fullmatch(r'index\.html|js/[\w-]+\.js|styles/[\w-]+\.css|assets/(?:crest\.png|(?:Regular|Medium|SemiBold|Bold|ExtraBold)\.ttf)',path):
        raise Http404
    file = (settings.FRONTEND / path).resolve()
    if not file.is_relative_to(settings.FRONTEND) or not file.is_file():
        raise Http404
    return FileResponse(file.open('rb'))


def reject_invalid(_):
    raise ValueError('Non-finite number')


def payload(request):
    if request.content_type == 'application/json':
        body = request.body.decode('utf-8')
    elif request.content_type == 'multipart/form-data' and request.path == '/api/portfolio':
        if set(request.POST) != {'payload'} or len(request.POST.getlist('payload'))!=1:
            raise Problem('Проверьте данные формы.')
        body = request.POST['payload']
    else:
        raise Problem('Неверный формат запроса.',415,'format')
    try:
        data = json.loads(body, parse_constant=reject_invalid)
        if not isinstance(data,dict):
            raise ValueError()
        # PostgreSQL text and JSONB cannot store NULs or unpaired surrogates.
        def validate(value):
            if isinstance(value,str):
                if '\x00' in value:
                    raise ValueError()
                value.encode()
            if isinstance(value,dict):
                for k,v in value.items():
                    validate(k)
                    validate(v)
            if isinstance(value,list):
                for item in value:
                    validate(item)
        validate(data)
    except (ValueError,RecursionError):
        raise Problem('Проверьте данные формы.') from None
    return data


def api(method='GET', role=None):
    def decorate(fn):
        @wraps(fn)
        def wrapper(request, *args, **kwargs):
            try:
                if request.method != method:
                    return error('Метод недоступен.',405,'method')
                # A pre-upgrade session may have been opened with a temporary code.
                if (request.user.is_authenticated and not request.user.is_staff
                        and not Student.objects.filter(user_id=request.user.pk,code_issued_at__isnull=True).exists()):
                    auth.logout(request)
                if role:
                    if not request.user.is_authenticated:
                        raise Problem('Войдите в аккаунт.',401,'login')
                    if role != 'any' and (role == 'admin') != request.user.is_staff:
                        raise Problem('Недостаточно прав.',403,'forbidden')
                if method == 'POST':
                    kwargs['data'] = payload(request)
                result = fn(request,*args,**kwargs)
                return JsonResponse(result) if isinstance(result,dict) else result
            except Problem as e:
                return error(str(e),e.status,e.code)
            except (RequestDataTooBig,TooManyFilesSent,TooManyFieldsSent):
                return error('Уменьшите размер файлов и повторите сохранение.',413,'size')
            except (MultiPartParserError,UnicodeError):
                return error('Неверный формат запроса.',400,'format')
            except IntegrityError:
                return error('Запись уже существует. Проверьте данные.',409,'conflict')
            except Http404:
                return not_found(request)
            except Exception as exc:
                # No URLs, payloads, SQL, credentials or session identifiers in logs.
                logging.getLogger('ccu').error('Failed operation %s (%s)',fn.__name__,type(exc).__name__)
                return internal_error(request)
        return wrapper
    return decorate
