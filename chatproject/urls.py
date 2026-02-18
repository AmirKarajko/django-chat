from django.contrib import admin
from django.urls import path, include
from django.contrib.auth.views import LogoutView
from django.views.generic import RedirectView
from chat.views import custom_login, custom_404

urlpatterns = [
    path('admin/', admin.site.urls),
    path('login/', custom_login, name='login'),
    path('accounts/login/', RedirectView.as_view(url='/login/', permanent=False)),
    path('register/', include('chat.urls')),
    path('accounts/register/', RedirectView.as_view(url='/register/', permanent=False)),
    path('logout/', LogoutView.as_view(next_page='login'), name='logout'),
    path('accounts/logout/', RedirectView.as_view(url='/logout/', permanent=False)),
    path('', include('chat.urls')),
]

handler404 = custom_404
