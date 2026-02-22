from django.urls import path
from . import views

app_name = 'chat'

urlpatterns = [
    path('', views.chat_room, name='room'),
    path('register/', views.register, name='register'),
    path('messages/', views.messages_list, name='messages'),
    path('messages/send/', views.send_message, name='send_message'),

    # private messages
    path('private/<int:user_id>/', views.private_messages_list, name='private_messages'),
    path('private/send/', views.send_private_message, name='send_private'),

    # admin user-management
    path('users/', views.users_list, name='users'),
    path('users/<int:user_id>/toggle_block/', views.toggle_block, name='toggle_block'),
    
    # online users API
    path('online/', views.get_online_users, name='online_users'),
]
