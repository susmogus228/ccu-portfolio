import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND = BASE_DIR / 'frontend'
SECRET_KEY = os.environ['DJANGO_SECRET_KEY']
DEBUG = False
ALLOWED_HOSTS = [s.strip() for s in os.getenv('ALLOWED_HOSTS','localhost,127.0.0.1').split(',') if s.strip()]
ROOT_URLCONF = 'ccu.urls'
APPEND_SLASH = False
INSTALLED_APPS = [
    'django.contrib.auth', 'django.contrib.contenttypes', 'django.contrib.sessions', 'ccu',
]
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'ccu.http.Boundary',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]
DATABASES = {'default': {
    'ENGINE': 'django.db.backends.postgresql',
    'NAME': 'portfolio', 'USER': os.environ['DB_USER'], 'PASSWORD': os.environ['DB_PASSWORD'],
    'HOST': 'db', 'PORT': 5432, 'CONN_MAX_AGE': 45, 'CONN_HEALTH_CHECKS': True,
}}
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
LANGUAGE_CODE = 'ru'
TIME_ZONE = 'Asia/Almaty'
USE_TZ = True
COOKIE_SUFFIX = os.getenv('CCU_INSTANCE','')
SESSION_COOKIE_NAME = 'ccu_session'+COOKIE_SUFFIX
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_AGE = 60*60*12
CSRF_COOKIE_NAME = 'ccu_csrf'+COOKIE_SUFFIX
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = 'Lax'
CSRF_FAILURE_VIEW = 'ccu.http.csrf_error'
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = os.getenv('HTTPS_ONLY') == '1'
SECURE_REFERRER_POLICY = 'no-referrer'
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
DATA_UPLOAD_MAX_MEMORY_SIZE = 40*1024*1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 512*1024
DATA_UPLOAD_MAX_NUMBER_FILES = 15
DATA_UPLOAD_MAX_NUMBER_FIELDS = 30
PASSWORD_HASHERS = ['django.contrib.auth.hashers.PBKDF2PasswordHasher']
AUTH_PASSWORD_VALIDATORS = [
    {'NAME':'django.contrib.auth.password_validation.'+name}
    for name in ('UserAttributeSimilarityValidator','CommonPasswordValidator','NumericPasswordValidator')
]
# Do not log URLs with private share tokens or request contents.
LOGGING = {
    'version': 1, 'disable_existing_loggers': False,
    'handlers': {'discard': {'class': 'logging.NullHandler'}},
    'loggers': {'django.request': {'handlers': ['discard'], 'propagate': False},
                'django.security': {'handlers': ['discard'], 'propagate': False}},
}
