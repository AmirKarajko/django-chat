from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required, user_passes_test
from django.contrib.auth.models import User
from django.http import JsonResponse, HttpResponseBadRequest
from .forms import CustomUserCreationForm
from .models import Message


def register(request):
    if request.method == 'POST':
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            return redirect('chat:room')
    else:
        form = CustomUserCreationForm()
    return render(request, 'register.html', {'form': form})


@login_required
def chat_room(request):
    # prevent users who were blocked while still having a session
    if not request.user.is_active:
        logout(request)
        return redirect('login')
    messages = Message.objects.order_by('-timestamp')[:50][::-1]
    return render(request, 'chat/room.html', {'messages': messages})


@login_required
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


# --- Admin: user management (only superusers) ---
@user_passes_test(lambda u: u.is_superuser)
def users_list(request):
    users = User.objects.order_by('username').all()
    return render(request, 'chat/users.html', {'users': users, 'current_user': request.user})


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
