from django.urls import path, re_path
from . import accounts, http, views

handler404 = http.not_found
handler500 = http.internal_error

urlpatterns = [
    path('',http.static),
    path('api/health',views.health),
    path('api/session',accounts.session),
    path('api/login',accounts.login),
    path('api/activate',accounts.activate),
    path('api/logout',accounts.logout),
    path('api/password',accounts.password),
    path('api/state',views.state),
    path('api/view/<slug:student_id>',views.preview),
    path('api/share/<slug:student_id>/<slug:token>',views.shared),
    path('api/files/<uuid:asset_id>',views.file),
    path('api/portfolio',views.portfolio),
    path('api/catalogue',views.catalogue),
    path('api/usage/<slug:key>',views.fields),
    path('api/audit',views.audit),
    re_path(r'^api/(?P<operation>groups|students|reset|delete)$',views.directory),
    path('<path:path>',http.static),
]
