from django.shortcuts import render, redirect
from django.contrib.auth import login
from .forms import CustomUserCreationForm
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse, HttpResponseBadRequest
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
    messages = Message.objects.order_by('-timestamp')[:50][::-1]
    return render(request, 'chat/room.html', {'messages': messages})


@login_required
def messages_list(request):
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
    if request.method != 'POST':
        return HttpResponseBadRequest('POST expected')
    content = request.POST.get('content', '').strip()
    if not content:
        return JsonResponse({'ok': False, 'error': 'Empty message'})
    m = Message.objects.create(user=request.user, content=content)
    return JsonResponse({'ok': True, 'id': m.id, 'timestamp': m.timestamp.isoformat()})
