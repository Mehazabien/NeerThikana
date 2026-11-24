/**
 * NeerThikana - In-App Messaging Frontend Script
 * Implements Feature 3: Real-time conversation threads & messaging
 */

document.addEventListener('DOMContentLoaded', () => {
  let currentRole = 'tenant';
  let currentUserId = 4;
  let currentConversationId = null;
  let activePropertyId = null;

  const threadList = document.getElementById('thread-list');
  const threadsCount = document.getElementById('threads-count');
  const emptyState = document.getElementById('empty-state');
  const activeChatHeader = document.getElementById('active-chat-header');
  const chatStream = document.getElementById('chat-stream');
  const chatComposer = document.getElementById('chat-composer');
  const messageInput = document.getElementById('message-input');

  const roleTenantBtn = document.getElementById('role-tenant-btn');
  const roleLandlordBtn = document.getElementById('role-landlord-btn');

  // Parse URL params (e.g. ?property_id=1 or ?role=landlord)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('role') === 'landlord') {
    setRole('landlord', 1);
  }
  const preselectedPropId = urlParams.get('property_id');

  // Role switching
  if (roleTenantBtn) {
    roleTenantBtn.addEventListener('click', () => setRole('tenant', 4));
  }
  if (roleLandlordBtn) {
    roleLandlordBtn.addEventListener('click', () => setRole('landlord', 1));
  }

  function setRole(role, userId) {
    currentRole = role;
    currentUserId = userId;

    if (role === 'tenant') {
      roleTenantBtn.classList.add('active');
      roleLandlordBtn.classList.remove('active');
    } else {
      roleLandlordBtn.classList.add('active');
      roleTenantBtn.classList.remove('active');
    }

    loadConversations();
  }

  // Load all conversation threads
  async function loadConversations() {
    try {
      const res = await fetch(`/api/messages/conversations?role=${currentRole}&user_id=${currentUserId}`);
      const json = await res.json();

      if (!json.success || !json.data) {
        threadList.innerHTML = `<li style="padding: 24px; text-align: center; color: var(--color-text-muted);">Failed to load conversations</li>`;
        return;
      }

      const threads = json.data;
      threadsCount.textContent = `${threads.length} ${threads.length === 1 ? 'Thread' : 'Threads'}`;

      if (threads.length === 0) {
        threadList.innerHTML = `
          <li style="padding: 30px 20px; text-align: center; color: var(--color-text-muted);">
            No conversations yet. Inquire about any property from the Explore page!
          </li>
        `;
        return;
      }

      threadList.innerHTML = '';
      threads.forEach(t => {
        const otherPartyName = currentRole === 'tenant' ? t.landlord_name : t.tenant_name;
        const otherPartyRole = currentRole === 'tenant' ? 'Landlord' : 'Tenant';

        const li = document.createElement('li');
        li.className = `thread-item ${currentConversationId === t.id ? 'active' : ''}`;
        li.setAttribute('data-id', t.id);

        const timeStr = new Date(t.last_message_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        li.innerHTML = `
          <img src="${t.property_image}" alt="" class="thread-thumb" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80';" />
          <div class="thread-info">
            <div class="thread-top">
              <span class="thread-name">${otherPartyName} <small style="font-weight:normal;color:#64748b;">(${otherPartyRole})</small></span>
              <span class="thread-time">${timeStr}</span>
            </div>
            <div class="thread-property">🏠 ${t.property_title}</div>
            <div class="thread-last-msg">${t.last_message}</div>
          </div>
          ${t.unread_count > 0 ? `<span class="unread-badge">${t.unread_count}</span>` : ''}
        `;

        li.addEventListener('click', () => {
          document.querySelectorAll('.thread-item').forEach(el => el.classList.remove('active'));
          li.classList.add('active');
          loadThread(t.id);
        });

        threadList.appendChild(li);
      });

      // If preselected property passed in URL, auto open it
      if (preselectedPropId && !currentConversationId) {
        const matching = threads.find(t => t.property_id === parseInt(preselectedPropId, 10));
        if (matching) {
          loadThread(matching.id);
        } else {
          // Initiate new conversation
          initiateConversationForProperty(parseInt(preselectedPropId, 10));
        }
      } else if (!currentConversationId && threads.length > 0) {
        // Auto-select first thread on desktop
        loadThread(threads[0].id);
      }

    } catch (err) {
      console.error('Error loading conversations:', err);
    }
  }

  // Load specific thread messages
  async function loadThread(conversationId) {
    currentConversationId = conversationId;

    try {
      const res = await fetch(`/api/messages/conversations/${conversationId}?role=${currentRole}`);
      const json = await res.json();

      if (!json.success || !json.data) return;

      const { conversation, messages } = json.data;
      activePropertyId = conversation.property_id;

      // Show chat elements
      emptyState.style.display = 'none';
      activeChatHeader.style.display = 'flex';
      chatStream.style.display = 'flex';
      chatComposer.style.display = 'flex';

      // Update header
      const otherName = currentRole === 'tenant' ? conversation.landlord_name : conversation.tenant_name;
      const otherPhone = currentRole === 'tenant' ? conversation.landlord_phone : conversation.tenant_phone;
      const otherRole = currentRole === 'tenant' ? 'Landlord' : 'Tenant';

      document.getElementById('chat-other-party-name').textContent = `${otherName} (${otherRole}) • ${otherPhone || ''}`;
      document.getElementById('chat-prop-title').textContent = `Regarding: ${conversation.property_title} (${conversation.property_location})`;
      document.getElementById('chat-prop-thumb').src = conversation.property_image || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80';
      document.getElementById('view-property-link').href = `/property?id=${conversation.property_id}`;

      // Render messages
      renderMessages(messages);

    } catch (err) {
      console.error('Error loading messages:', err);
    }
  }

  function renderMessages(messages) {
    chatStream.innerHTML = '';

    if (messages.length === 0) {
      chatStream.innerHTML = `
        <div style="text-align: center; color: var(--color-text-muted); margin: auto;">
          Start the conversation by sending a message below.
        </div>
      `;
      return;
    }

    messages.forEach(m => {
      const isOutgoing = m.sender_role === currentRole;
      const bubble = document.createElement('div');
      bubble.className = `message-bubble ${isOutgoing ? 'outgoing' : 'incoming'}`;

      const timeStr = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      bubble.innerHTML = `
        <div style="font-size: 0.72rem; opacity: 0.85; margin-bottom: 2px;">
          ${isOutgoing ? 'You' : m.sender_name}
        </div>
        <div>${m.message_text}</div>
        <div class="message-meta">${timeStr}</div>
      `;

      chatStream.appendChild(bubble);
    });

    // Scroll to bottom
    chatStream.scrollTop = chatStream.scrollHeight;
  }

  // Send message
  if (chatComposer) {
    chatComposer.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = messageInput.value.trim();
      if (!text) return;

      const payload = {
        conversation_id: currentConversationId,
        property_id: activePropertyId,
        sender_id: currentUserId,
        sender_role: currentRole,
        sender_name: currentRole === 'tenant' ? 'Rahimul Islam' : 'Kabir Chowdhury',
        message_text: text
      };

      try {
        const res = await fetch('/api/messages/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (json.success) {
          messageInput.value = '';
          currentConversationId = json.conversation_id;
          loadThread(json.conversation_id);
          loadConversations();
        }
      } catch (err) {
        console.error('Error sending message:', err);
      }
    });
  }

  // Pre-load
  loadConversations();
});
