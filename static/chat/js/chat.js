// Simple AJAX polling chat client

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
}

async function fetchMessages() {
  try {
    const res = await fetch('/messages/');
    const data = await res.json();
    const container = document.getElementById('messages');
    container.innerHTML = '';
    data.messages.forEach(m => {
      const el = document.createElement('div');
      el.className = 'message';
      el.innerHTML = `<strong>${escapeHtml(m.user)}</strong>: ${escapeHtml(m.content)} <span class="ts">${new Date(m.timestamp).toLocaleTimeString()}</span>`;
      container.appendChild(el);
    });
    container.scrollTop = container.scrollHeight;
  } catch (err) {
    console.error('fetchMessages', err);
  }
}

function escapeHtml(unsafe) {
  return unsafe
       .replace(/&/g, "&amp;")
       .replace(/</g, "&lt;")
       .replace(/>/g, "&gt;")
       .replace(/\"/g, "&quot;")
       .replace(/\'/g, "&#039;");
}

async function sendMessage(e) {
  e.preventDefault();
  const textarea = document.getElementById('content');
  const content = textarea.value.trim();
  if (!content) return;
  const form = new FormData();
  form.append('content', content);
  try {
    const res = await fetch('/messages/send/', {
      method: 'POST',
      headers: {
        'X-CSRFToken': getCookie('csrftoken')
      },
      body: form
    });
    const j = await res.json();
    if (j.ok) {
      textarea.value = '';
      fetchMessages();
    } else {
      alert(j.error || 'Error sending');
    }
  } catch (err) {
    console.error('sendMessage', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('send-form');
  form.addEventListener('submit', sendMessage);
  fetchMessages();
  setInterval(fetchMessages, 1500);
});
