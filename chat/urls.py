from django.urls import path
from . import views

app_name = 'chat'

urlpatterns = [
    path('', views.chat_room, name='room'),
    path('register/', views.register, name='register'),
    path('messages/', views.messages_list, name='messages'),
    path('messages/send/', views.send_message, name='send_message'),

    # admin user-management
    path('users/', views.users_list, name='users'),
    path('users/<int:user_id>/toggle_block/', views.toggle_block, name='toggle_block'),
]
