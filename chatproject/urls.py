from django.contrib import admin
from django.urls import path, include
from django.contrib.auth.views import LogoutView
from django.views.generic import RedirectView
from chat.views import custom_login, custom_404

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # Authentication URLs
    path('login/', custom_login, name='login'),
    path('logout/', LogoutView.as_view(next_page='login'), name='logout'),
    
    # Include chat app URLs (includes register, messages, private messages, users, etc.)
    path('', include('chat.urls')),
    
    # Redirect legacy Django auth URLs to our custom URLs
    path('accounts/login/', RedirectView.as_view(url='/login/', permanent=True)),
    path('accounts/logout/', RedirectView.as_view(url='/logout/', permanent=True)),
    path('accounts/register/', RedirectView.as_view(url='/register/', permanent=True)),
]

handler404 = custom_404
