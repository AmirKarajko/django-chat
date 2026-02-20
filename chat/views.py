from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.decorators import login_required, user_passes_test
from django.contrib.auth.models import User
from django.contrib.auth.forms import AuthenticationForm
from django.http import JsonResponse, HttpResponseBadRequest
from django.contrib.auth.signals import user_logged_in, user_logged_out
from django.dispatch import receiver
from .forms import CustomUserCreationForm
from .models import Message, PrivateMessage, UserProfile
from django.db.models import Q
from functools import wraps


def update_last_activity(view_func):
    """Decorator to update user's last_activity timestamp on each request."""
    @wraps(view_func)
    def wrapped_view(request, *args, **kwargs):
        if request.user.is_authenticated:
            profile, created = UserProfile.objects.get_or_create(user=request.user)
            profile.save()  # Triggers auto_now on last_activity field
        return view_func(request, *args, **kwargs)
    return wrapped_view


def register(request):
    if request.user.is_authenticated:
        return redirect('chat:room')
    if request.method == 'POST':
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            return redirect('chat:room')
    else:
        form = CustomUserCreationForm()
    return render(request, 'register.html', {'form': form})


def custom_login(request):
    """Custom login view that doesn't redirect authenticated users."""
    if request.user.is_authenticated:
        return redirect('chat:room')
    if request.method == 'POST':
        form = AuthenticationForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            next_url = request.GET.get('next', 'chat:room')
            return redirect(next_url)
    else:
        form = AuthenticationForm()
    return render(request, 'registration/login.html', {'form': form})


@login_required
@update_last_activity
def chat_room(request):
    # prevent users who were blocked while still having a session
    if not request.user.is_active:
        logout(request)
        return redirect('login')
    messages = Message.objects.order_by('-timestamp')[:50][::-1]
    users = User.objects.exclude(id=request.user.id).order_by('username')[:200]
    return render(request, 'chat/room.html', {'messages': messages, 'users': users})


@login_required
@update_last_activity
def messages_list(request):
    if not request.user.is_active:
        logout(request)
        return JsonResponse({'messages': []})
    if request.method != 'GET':
        return HttpResponseBadRequest('GET expected')
    msgs = Message.objects.order_by('-timestamp')[:50][::-1]
    data = [
        {'user': m.user.username, 'content': m.content, 'timestamp': m.timestamp.isoformat()}
        for m in msgs
    ]
    return JsonResponse({'messages': data})


@login_required
@update_last_activity
def send_message(request):
    # block POSTs from users that have been disabled by admin
    if not request.user.is_active:
        logout(request)
        return JsonResponse({'ok': False, 'error': 'User blocked'})
    if request.method != 'POST':
        return HttpResponseBadRequest('POST expected')
    content = request.POST.get('content', '').strip()
    if not content:
        return JsonResponse({'ok': False, 'error': 'Empty message'})
    m = Message.objects.create(user=request.user, content=content)
    return JsonResponse({'ok': True, 'id': m.id, 'timestamp': m.timestamp.isoformat()})


@update_last_activity
@login_required
def private_messages_list(request, user_id):
    if not request.user.is_active:
        logout(request)
        return JsonResponse({'messages': []})
    if request.method != 'GET':
        return HttpResponseBadRequest('GET expected')
    other = get_object_or_404(User, id=user_id)
    msgs = PrivateMessage.objects.filter(
        (Q(sender=request.user, recipient=other) | Q(sender=other, recipient=request.user))
    ).order_by('timestamp')[:200]
    data = [
        {'user': m.sender.username, 'content': m.content, 'timestamp': m.timestamp.isoformat()}
        for m in msgs
    ]
    return JsonResponse({'messages': data, 'other': other.username})


@update_last_activity
@login_required
def send_private_message(request):
    if not request.user.is_active:
        logout(request)
        return JsonResponse({'ok': False, 'error': 'User blocked'})
    if request.method != 'POST':
        return HttpResponseBadRequest('POST expected')
    recipient_id = request.POST.get('recipient_id')
    content = request.POST.get('content', '').strip()
    if not recipient_id or not content:
        return JsonResponse({'ok': False, 'error': 'Missing recipient or empty message'})
    recipient = get_object_or_404(User, id=recipient_id)
    m = PrivateMessage.objects.create(sender=request.user, recipient=recipient, content=content)
    return JsonResponse({'ok': True, 'id': m.id, 'timestamp': m.timestamp.isoformat()})


# --- Admin: user management (only superusers) ---
@user_passes_test(lambda u: u.is_superuser)
def users_list(request):
    users = User.objects.order_by('username').all()
    blocked_count = users.filter(is_active=False).count()
    online_count = 0
    for u in users:
        try:
            if u.profile.is_active_now():
                online_count += 1
        except:
            pass
    return render(request, 'chat/users.html', {
        'users': users, 
        'current_user': request.user,
        'blocked_count': blocked_count,
        'online_count': online_count
    })


@user_passes_test(lambda u: u.is_superuser)
def toggle_block(request, user_id):
    if request.method != 'POST':
        return HttpResponseBadRequest('POST expected')
    if int(user_id) == request.user.id:
        return HttpResponseBadRequest('Cannot block yourself')
    target = get_object_or_404(User, id=user_id)
    target.is_active = not target.is_active
    target.save()
    return redirect('chat:users')


# Signal handlers to track user online/offline status
@receiver(user_logged_in)
def user_logged_in_handler(sender, request, user, **kwargs):
    """Mark user as online when they log in."""
    profile, created = UserProfile.objects.get_or_create(user=user)
    profile.is_online = True
    profile.save()


@receiver(user_logged_out)
def user_logged_out_handler(sender, request, user, **kwargs):
    """Mark user as offline when they log out."""
    try:
        profile = UserProfile.objects.get(user=user)
        profile.is_online = False
        profile.save()
    except UserProfile.DoesNotExist:
        pass


# Custom 404 handler
def custom_404(request, exception=None):
    """Handle 404 errors by redirecting to login or chat."""
    if request.user.is_authenticated:
        return redirect('chat:room')
    return redirect('login')


# API endpoint for getting online users
@login_required
def get_online_users(request):
    """Return list of online users with their status."""
    if not request.user.is_active:
        return JsonResponse({'users': []})
    
    # Get all users except current user
    users = User.objects.exclude(id=request.user.id).select_related('profile')
    
    user_list = []
    for user in users:
        try:
            profile = user.profile
            is_online = profile.is_active_now()
        except UserProfile.DoesNotExist:
            is_online = False
        
        user_list.append({
            'id': user.id,
            'username': user.username,
            'is_online': is_online,
        })
    
    return JsonResponse({'users': user_list})
