// Chat client with Public / Private tabs

function getCookie(name) {
  const v = `; ${document.cookie}`;
  const parts = v.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
}

function escapeHtml(unsafe) {
  if (unsafe == null) return '';
  const div = document.createElement('div');
  div.textContent = unsafe;
  return div.innerHTML;
}

let activeTab = 'public';
let currentRecipientId = null;
let pollTimer = null;
let onlineUsersTimer = null;

function renderMessages(list, autoScroll = true) {
  const container = document.getElementById('messages');
  // Remember current scroll position before updating
  const wasAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 100;
  const previousHeight = container.scrollHeight;
  
  container.innerHTML = '';
  if (!list || list.length === 0) {
    container.innerHTML = '<div class="text-center text-slate-500 py-12">No messages yet. Start the conversation!</div>';
    container.scrollTop = container.scrollHeight;
    return;
  }
  
  list.forEach(m => {
    const el = document.createElement('div');
    el.className = 'message bg-white p-4 rounded-lg border border-slate-200 hover:shadow-sm transition';
    const time = new Date(m.timestamp).toLocaleTimeString();
    el.innerHTML = `
      <div class="flex justify-between items-start gap-3">
        <div class="flex-1">
          <strong class="text-slate-900">${escapeHtml(m.user)}</strong>
          <p class="text-slate-700 mt-1 break-words">${escapeHtml(m.content)}</p>
        </div>
        <span class="message-time text-xs text-slate-500 whitespace-nowrap">${time}</span>
      </div>
    `;
    container.appendChild(el);
  });
  
  // Smart scroll: only auto-scroll if user was at bottom or autoScroll is true
  setTimeout(() => {
    if (autoScroll || wasAtBottom) {
      container.scrollTop = container.scrollHeight;
    } else {
      // Maintain relative scroll position when user is reading older messages
      container.scrollTop = container.scrollHeight - previousHeight;
    }
  }, 50);
}

async function fetchPublicMessages() {
  try {
    const res = await fetch('/messages/');
    const data = await res.json();
    renderMessages(data.messages);
  } catch (err) {
    console.error('fetchPublicMessages', err);
  }
}

async function fetchPrivateMessages(recipientId) {
  if (!recipientId) return renderMessages([]);
  try {
    const res = await fetch(`/private/${recipientId}/`);
    const data = await res.json();
    renderMessages(data.messages);
  } catch (err) {
    console.error('fetchPrivateMessages', err);
  }
}

async function fetchOnlineUsers() {
  try {
    const res = await fetch('/online/');
    const data = await res.json();
    renderUserList(data.users);
  } catch (err) {
    console.error('fetchOnlineUsers', err);
  }
}

function renderUserList(users) {
  const container = document.getElementById('users');
  if (!users || users.length === 0) {
    container.innerHTML = '<div class="text-center text-slate-500 text-sm py-8">No other users.</div>';
    return;
  }
  
  container.innerHTML = '';
  users.forEach(user => {
    const el = document.createElement('div');
    el.className = 'user-item px-4 py-3 rounded-lg cursor-pointer transition hover:bg-blue-50 border border-transparent hover:border-blue-200';
    el.setAttribute('data-user-id', user.id);
    el.setAttribute('data-username', user.username);
    
    // Online/Offline indicator
    const statusColor = user.is_online ? 'bg-green-500' : 'bg-gray-400';
    const statusText = user.is_online ? 'Online' : 'Offline';
    const statusBg = user.is_online ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600';
    
    el.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="relative">
          <div class="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
            <span class="text-slate-600 font-semibold">${escapeHtml(user.username.charAt(0).toUpperCase())}</span>
          </div>
          <div class="absolute bottom-0 right-0 w-3 h-3 ${statusColor} rounded-full border-2 border-white"></div>
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-semibold text-slate-900 truncate">${escapeHtml(user.username)}</div>
          <div class="text-xs ${statusBg} px-2 py-0.5 rounded-full inline-block mt-1">${statusText}</div>
        </div>
      </div>
    `;
    
    el.addEventListener('click', () => selectUser(el));
    container.appendChild(el);
  });
}

async function sendMessage(e) {
  e.preventDefault();
  const textarea = document.getElementById('content');
  const content = textarea.value.trim();
  if (!content) return;

  if (activeTab === 'public') {
    const form = new FormData();
    form.append('content', content);
    try {
      const res = await fetch('/messages/send/', {
        method: 'POST',
        headers: { 'X-CSRFToken': getCookie('csrftoken') },
        body: form
      });
      const j = await res.json();
      if (j.ok) {
        textarea.value = '';
        fetchPublicMessages();
      } else {
        alert(j.error || 'Error sending');
      }
    } catch (err) {
      console.error(err);
    }
  } else {
    if (!currentRecipientId) { alert('Select a user first'); return; }
    const form = new FormData();
    form.append('content', content);
    form.append('recipient_id', currentRecipientId);
    try {
      const res = await fetch('/private/send/', {
        method: 'POST',
        headers: { 'X-CSRFToken': getCookie('csrftoken') },
        body: form
      });
      const j = await res.json();
      if (j.ok) {
        textarea.value = '';
        fetchPrivateMessages(currentRecipientId);
      } else {
        alert(j.error || 'Error sending');
      }
    } catch (err) {
      console.error(err);
    }
  }
}

function setActiveTab(tab) {
  activeTab = tab;
  const tabPublic = document.getElementById('tab-public');
  const tabPrivate = document.getElementById('tab-private');
  const userList = document.getElementById('user-list');
  
  if (tab === 'public') {
    tabPublic.classList.remove('bg-slate-100', 'text-slate-700');
    tabPublic.classList.add('bg-blue-600', 'text-white');
    tabPrivate.classList.remove('bg-blue-600', 'text-white');
    tabPrivate.classList.add('bg-slate-100', 'text-slate-700');
  } else {
    tabPrivate.classList.remove('bg-slate-100', 'text-slate-700');
    tabPrivate.classList.add('bg-blue-600', 'text-white');
    tabPublic.classList.remove('bg-blue-600', 'text-white');
    tabPublic.classList.add('bg-slate-100', 'text-slate-700');
  }
  
  userList.style.display = tab === 'private' ? 'block' : 'none';
  document.getElementById('recipient_id').value = tab === 'private' && currentRecipientId ? currentRecipientId : '';

  startPolling();
  if (tab === 'public') fetchPublicMessages(); else fetchPrivateMessages(currentRecipientId);
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  if (activeTab === 'public') {
    pollTimer = setInterval(fetchPublicMessages, 1500);
  } else if (activeTab === 'private' && currentRecipientId) {
    pollTimer = setInterval(() => fetchPrivateMessages(currentRecipientId), 1500);
  }
}

function startOnlineUsersPolling() {
  // Fetch online users immediately
  fetchOnlineUsers();
  // Then poll every 5 seconds
  if (onlineUsersTimer) clearInterval(onlineUsersTimer);
  onlineUsersTimer = setInterval(fetchOnlineUsers, 5000);
}

function selectUser(el) {
  const id = el.getAttribute('data-user-id');
  if (!id) return;
  document.querySelectorAll('.user-item').forEach(n => n.classList.remove('selected'));
  el.classList.add('selected');
  currentRecipientId = id;
  document.getElementById('recipient_id').value = id;
  setActiveTab('private');
  fetchPrivateMessages(id);
}

// Mobile users sidebar toggle
function initMobileSidebar() {
  const toggleBtn = document.getElementById('toggle-users');
  const userList = document.getElementById('user-list');
  const closeBtn = document.getElementById('close-users');
  
  if (toggleBtn && userList) {
    toggleBtn.addEventListener('click', () => {
      userList.classList.remove('hidden');
      userList.classList.add('flex');
    });
    
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        userList.classList.add('hidden');
        userList.classList.remove('flex');
      });
    }
  }
}

// Mobile navigation toggle
function initMobileNav() {
  const navToggle = document.getElementById('nav-toggle');
  const navDropdown = document.getElementById('nav-dropdown');
  
  if (navToggle && navDropdown) {
    navToggle.addEventListener('click', () => {
      navDropdown.classList.toggle('hidden');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('send-form').addEventListener('submit', sendMessage);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      setActiveTab(tab);
    });
  });

  // Start polling for online users
  startOnlineUsersPolling();

  // Initialize mobile sidebar toggle
  initMobileSidebar();

  // Initialize mobile navigation toggle
  initMobileNav();

  setActiveTab('public');
});
