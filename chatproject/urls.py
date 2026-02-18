from django.contrib import admin
from django.urls import path, include
from django.contrib.auth.views import LogoutView
from chat.views import custom_login

urlpatterns = [
    path('admin/', admin.site.urls),
    path('accounts/login/', custom_login, name='login'),
    path('accounts/logout/', LogoutView.as_view(next_page='login'), name='logout'),
    path('', include('chat.urls')),
]
