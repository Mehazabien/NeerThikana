/**
 * NeerThikana - In-App Messaging Frontend Script (XSS-safe & session-verified)
 * No client-side role switching / impersonation — identity comes strictly from server session.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

  const threadList = document.getElementById('thread-list');
  const threadsCount = document.getElementById('threads-count');
  const emptyState = document.getElementById('empty-state');
  const activeChatHeader = document.getElementById('active-chat-header');
  const chatStream = document.getElementById('chat-stream');
  const chatComposer = document.getElementById('chat-composer');
  const messageInput = document.getElementById('message-input');
  const identityEl = document.getElementById('messages-user-identity');

  const session = await window.NeerAuth.getSession();
  if (!session.authenticated || !session.user) {
    window.location.replace('/login?redirect=/messages');
    return;
  }

  const currentUser = session.user;
  const isDemo = Boolean(currentUser.is_demo);
  if (identityEl) {
    identityEl.textContent = `${currentUser.full_name} (${currentUser.role})${isDemo ? ' · read-only demo' : ''}`;
  }
  const sendBtn = document.getElementById('send-msg-btn');
  if (isDemo && sendBtn && messageInput) {
    sendBtn.disabled = true;
    sendBtn.textContent = 'Read-only demo';
    messageInput.disabled = true;
    messageInput.placeholder = 'Demo accounts preview messaging in read-only mode.';
  }

  let currentConversationId = null;
  let activePropertyId = null;
  const urlParams = new URLSearchParams(window.location.search);
  const preselectedPropId = urlParams.get('property_id');

  async function loadConversations() {
    try {
      const res = await fetch('/api/messages/conversations');
      const json = await res.json();

      if (!json.success || !json.data) {
        threadList.innerHTML = '<li style="padding: 24px; text-align: center; color: var(--color-text-muted);">Failed to load conversations</li>';
        return;
      }

      const threads = json.data;
      threadsCount.textContent = `${threads.length} ${threads.length === 1 ? 'Thread' : 'Threads'}`;

      threadList.textContent = '';
      if (threads.length === 0 && !preselectedPropId) {
        threadList.innerHTML = '<li style="padding: 30px 20px; text-align: center; color: var(--color-text-muted);">No conversations yet. Inquire about any property from the Explore page!</li>';
        return;
      }

      threads.forEach(t => {
        const isCurrentTenant = String(t.tenant_id) === String(currentUser.id);
        const otherPartyName = isCurrentTenant ? t.landlord_name : t.tenant_name;
        const otherPartyRole = isCurrentTenant ? 'Landlord' : 'Tenant';
        const timeStr = new Date(t.last_message_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const li = document.createElement('li');
        li.className = `thread-item ${currentConversationId === t.id ? 'active' : ''}`;
        li.setAttribute('data-id', String(t.id));
        li.innerHTML = `
          <img src="${esc(safeUrl(t.property_image))}" alt="" class="thread-thumb" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
          <div class="thread-info">
            <div class="thread-top">
              <span class="thread-name">${esc(otherPartyName)} <small style="font-weight:normal;color:#64748b;">(${esc(otherPartyRole)})</small></span>
              <span class="thread-time">${esc(timeStr)}</span>
            </div>
            <div class="thread-property">🏠 ${esc(t.property_title)}</div>
            <div class="thread-last-msg"></div>
          </div>
          ${t.unread_count > 0 ? `<span class="unread-badge">${esc(t.unread_count)}</span>` : ''}
        `;
        li.querySelector('.thread-last-msg').textContent = t.last_message || '';

        li.addEventListener('click', () => {
          document.querySelectorAll('.thread-item').forEach(el => el.classList.remove('active'));
          li.classList.add('active');
          loadThread(t.id);
        });
        threadList.appendChild(li);
      });

      window.NeerSafe.bindImageFallbacks(threadList);

      if (preselectedPropId && !currentConversationId) {
        const pid = parseInt(preselectedPropId, 10);
        const matching = threads.find(t => Number(t.property_id) === pid);
        if (matching) {
          loadThread(matching.id);
        } else {
          // Prepare composer for first message on this property
          activePropertyId = pid;
          emptyState.style.display = 'none';
          activeChatHeader.style.display = 'flex';
          chatStream.style.display = 'flex';
          chatComposer.style.display = 'flex';
          document.getElementById('chat-other-party-name').textContent = 'New Inquiry';
          document.getElementById('chat-prop-title').textContent = `Property #${pid}`;
          document.getElementById('view-property-link').href = `/property?id=${encodeURIComponent(pid)}`;
          chatStream.textContent = '';
        }
      } else if (!currentConversationId && threads.length > 0) {
        loadThread(threads[0].id);
      }
    } catch {
      console.error('Error loading conversations');
    }
  }

  async function loadThread(conversationId) {
    currentConversationId = conversationId;
    try {
      const res = await fetch(`/api/messages/conversations/${encodeURIComponent(conversationId)}`);
      const json = await res.json();
      if (!json.success || !json.data) return;

      const { conversation, messages } = json.data;
      activePropertyId = conversation.property_id;

      emptyState.style.display = 'none';
      activeChatHeader.style.display = 'flex';
      chatStream.style.display = 'flex';
      chatComposer.style.display = 'flex';

      const isCurrentTenant = String(conversation.tenant_id) === String(currentUser.id);
      const otherName = isCurrentTenant ? conversation.landlord_name : conversation.tenant_name;
      const otherPhone = isCurrentTenant ? conversation.landlord_phone : conversation.tenant_phone;
      const otherRole = isCurrentTenant ? 'Landlord' : 'Tenant';

      document.getElementById('chat-other-party-name').textContent = `${otherName} (${otherRole})${otherPhone ? ' • ' + otherPhone : ''}`;
      document.getElementById('chat-prop-title').textContent = `Regarding: ${conversation.property_title} (${conversation.property_location})`;
      document.getElementById('chat-prop-thumb').src = safeUrl(conversation.property_image);
      document.getElementById('view-property-link').href = `/property?id=${encodeURIComponent(conversation.property_id)}`;

      renderMessages(messages);
    } catch {
      console.error('Error loading messages');
    }
  }

  function renderMessages(messages) {
    chatStream.textContent = '';
    if (messages.length === 0) {
      chatStream.innerHTML = '<div style="text-align: center; color: var(--color-text-muted); margin: auto;">Start the conversation by sending a message below.</div>';
      return;
    }

    messages.forEach(m => {
      const isOutgoing = String(m.sender_id) === String(currentUser.id);
      const bubble = document.createElement('div');
      bubble.className = `message-bubble ${isOutgoing ? 'outgoing' : 'incoming'}`;
      const timeStr = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const senderDiv = document.createElement('div');
      senderDiv.style.fontSize = '0.72rem';
      senderDiv.style.opacity = '0.85';
      senderDiv.style.marginBottom = '2px';
      senderDiv.textContent = isOutgoing ? 'You' : (m.sender_name || 'User');

      const bodyDiv = document.createElement('div');
      bodyDiv.textContent = m.message_text || '';

      const metaDiv = document.createElement('div');
      metaDiv.className = 'message-meta';
      metaDiv.textContent = timeStr;

      bubble.appendChild(senderDiv);
      bubble.appendChild(bodyDiv);
      bubble.appendChild(metaDiv);
      chatStream.appendChild(bubble);
    });

    chatStream.scrollTop = chatStream.scrollHeight;
  }

  if (chatComposer) {
    chatComposer.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = messageInput.value.trim();
      if (!text) return;

      try {
        const res = await fetch('/api/messages/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversation_id: currentConversationId,
            property_id: activePropertyId,
            message_text: text
          })
        });
        const json = await res.json();
        if (json.success) {
          messageInput.value = '';
          currentConversationId = json.conversation_id;
          loadThread(json.conversation_id);
          loadConversations();
        } else {
          alert(json.message || 'Failed to send message.');
        }
      } catch {
        console.error('Error sending message');
      }
    });
  }

  loadConversations();
});
