// Chat client with Public / Private tabs

function getCookie(name) {
  const v = `; ${document.cookie}`;
  const parts = v.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/\'/g, "&#039;");
}

let activeTab = 'public'; // 'public' or 'private'
let currentRecipientId = null;
let pollTimer = null;

function renderMessages(list) {
  const container = document.getElementById('messages');
  container.innerHTML = '';
  if (!list || list.length === 0) {
    container.innerHTML = '<div class="muted">No messages yet.</div>';
    container.scrollTop = container.scrollHeight;
    return;
  }
  list.forEach(m => {
    const el = document.createElement('div');
    el.className = 'message';
    el.innerHTML = `<strong>${escapeHtml(m.user)}</strong>: ${escapeHtml(m.content)} <span class="ts">${new Date(m.timestamp).toLocaleTimeString()}</span>`;
    container.appendChild(el);
  });
  container.scrollTop = container.scrollHeight;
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
  document.getElementById('tab-public').classList.toggle('active', tab === 'public');
  document.getElementById('tab-private').classList.toggle('active', tab === 'private');
  document.getElementById('user-list').style.display = tab === 'private' ? 'block' : 'none';
  document.getElementById('recipient_id').value = tab === 'private' && currentRecipientId ? currentRecipientId : '';

  // layout: make public chat full width when public tab is active
  const grid = document.querySelector('.chat-grid');
  if (grid) grid.classList.toggle('fullwidth', tab === 'public');



  // start polling for the active view
  startPolling();
  // fetch immediately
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

function selectUser(el) {
  const id = el.getAttribute('data-user-id');
  if (!id) return;
  // highlight
  document.querySelectorAll('.user-item').forEach(n => n.classList.remove('selected'));
  el.classList.add('selected');
  currentRecipientId = id;
  document.getElementById('recipient_id').value = id;
  setActiveTab('private');
  fetchPrivateMessages(id);
}


// DOM ready ---------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // wire send form
  document.getElementById('send-form').addEventListener('submit', sendMessage);

  // tabs
  document.getElementById('tab-public').addEventListener('click', () => setActiveTab('public'));
  document.getElementById('tab-private').addEventListener('click', () => setActiveTab('private'));

  // user list clicks
  document.querySelectorAll('.user-item').forEach(el => el.addEventListener('click', () => selectUser(el)));



  // initial state
  setActiveTab('public');
});
