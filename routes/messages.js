/**
 * NeerThikana - Tenant-Landlord Messaging API Routes
 * Implements Feature 3: In-App Direct Messaging
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

function getStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'));
}

function saveStore(data) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/messages/conversations - List conversations for a user
router.get('/conversations', (req, res) => {
  try {
    const store = getStore();
    const role = req.query.role || 'tenant'; // 'tenant' or 'landlord'
    const userId = parseInt(req.query.user_id || (role === 'landlord' ? '1' : '4'), 10);

    const convs = (store.conversations || []).filter(c => {
      return role === 'landlord' ? c.landlord_id === userId : c.tenant_id === userId;
    });

    // Enrich conversation metadata
    const enriched = convs.map(c => {
      const prop = (store.properties || []).find(p => p.id === c.property_id) || {
        title: 'Rental Flat',
        thana: 'Dhaka',
        district: 'Dhaka'
      };
      const photo = (store.property_photos || []).find(ph => ph.property_id === c.property_id) || {
        photo_url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80'
      };
      const tenant = (store.users || []).find(u => u.id === c.tenant_id) || { full_name: 'Rahimul Islam' };
      const landlord = (store.users || []).find(u => u.id === c.landlord_id) || { full_name: 'Kabir Chowdhury' };

      const convMessages = (store.messages || []).filter(m => m.conversation_id === c.id);
      const lastMsg = convMessages.length > 0 ? convMessages[convMessages.length - 1] : null;
      const unreadCount = convMessages.filter(m => !m.is_read && m.sender_role !== role).length;

      return {
        id: c.id,
        property_id: c.property_id,
        property_title: prop.title,
        property_location: `${prop.thana}, ${prop.district}`,
        property_image: photo.photo_url,
        tenant_id: c.tenant_id,
        tenant_name: tenant.full_name,
        landlord_id: c.landlord_id,
        landlord_name: landlord.full_name,
        last_message: lastMsg ? lastMsg.message_text : 'No messages yet',
        last_message_time: lastMsg ? lastMsg.created_at : c.created_at,
        unread_count: unreadCount
      };
    });

    // Sort by most recent activity
    enriched.sort((a, b) => new Date(b.last_message_time) - new Date(a.last_message_time));

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (err) {
    console.error('Error fetching conversations:', err);
    res.status(500).json({ success: false, message: 'Failed to load conversations' });
  }
});

// GET /api/messages/conversations/:id - Get conversation history
router.get('/conversations/:id', (req, res) => {
  try {
    const convId = parseInt(req.params.id, 10);
    const role = req.query.role || 'tenant';
    const store = getStore();

    const conversation = (store.conversations || []).find(c => c.id === convId);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation thread not found' });
    }

    const prop = (store.properties || []).find(p => p.id === conversation.property_id) || {};
    const photo = (store.property_photos || []).find(ph => ph.property_id === conversation.property_id) || {};
    const tenant = (store.users || []).find(u => u.id === conversation.tenant_id) || {};
    const landlord = (store.users || []).find(u => u.id === conversation.landlord_id) || {};

    // Mark messages sent by the other party as read
    let updated = false;
    (store.messages || []).forEach(m => {
      if (m.conversation_id === convId && m.sender_role !== role && !m.is_read) {
        m.is_read = true;
        updated = true;
      }
    });

    if (updated) {
      saveStore(store);
    }

    const convMessages = (store.messages || [])
      .filter(m => m.conversation_id === convId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    res.json({
      success: true,
      data: {
        conversation: {
          id: conversation.id,
          property_id: conversation.property_id,
          property_title: prop.title,
          property_location: `${prop.thana}, ${prop.district}`,
          property_image: photo.photo_url,
          tenant_name: tenant.full_name,
          tenant_phone: tenant.phone,
          landlord_name: landlord.full_name,
          landlord_phone: landlord.phone
        },
        messages: convMessages
      }
    });
  } catch (err) {
    console.error('Error loading thread:', err);
    res.status(500).json({ success: false, message: 'Failed to load thread' });
  }
});

// POST /api/messages/send - Send a message or start a new thread
router.post('/send', (req, res) => {
  try {
    const {
      conversation_id,
      property_id,
      sender_id,
      sender_role,
      sender_name,
      message_text
    } = req.body;

    if (!message_text || !message_text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text cannot be empty' });
    }

    const store = getStore();
    if (!store.conversations) store.conversations = [];
    if (!store.messages) store.messages = [];

    let targetConvId = parseInt(conversation_id || '0', 10);

    // If conversation_id is not provided, look up by property_id and sender
    if (!targetConvId && property_id) {
      const propId = parseInt(property_id, 10);
      const prop = (store.properties || []).find(p => p.id === propId);
      if (!prop) {
        return res.status(404).json({ success: false, message: 'Property not found' });
      }

      const tenantId = sender_role === 'tenant' ? (parseInt(sender_id, 10) || 4) : 4;
      const landlordId = prop.landlord_id;

      let existing = store.conversations.find(c => c.property_id === propId && c.tenant_id === tenantId && c.landlord_id === landlordId);

      if (!existing) {
        targetConvId = store.conversations.length > 0 ? Math.max(...store.conversations.map(c => c.id)) + 1 : 1;
        const newConv = {
          id: targetConvId,
          property_id: propId,
          tenant_id: tenantId,
          landlord_id: landlordId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        store.conversations.push(newConv);
      } else {
        targetConvId = existing.id;
        existing.updated_at = new Date().toISOString();
      }
    }

    const newMsgId = store.messages.length > 0 ? Math.max(...store.messages.map(m => m.id)) + 1 : 1;
    const newMsg = {
      id: newMsgId,
      conversation_id: targetConvId,
      sender_id: parseInt(sender_id || (sender_role === 'landlord' ? '1' : '4'), 10),
      sender_role: sender_role || 'tenant',
      sender_name: sender_name || (sender_role === 'landlord' ? 'Kabir Chowdhury' : 'Rahimul Islam'),
      message_text: message_text.trim(),
      is_read: false,
      created_at: new Date().toISOString()
    };

    store.messages.push(newMsg);

    // Update conversation timestamp
    const c = store.conversations.find(conv => conv.id === targetConvId);
    if (c) c.updated_at = newMsg.created_at;

    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: newMsg,
      conversation_id: targetConvId
    });
  } catch (err) {
    console.error('Error sending message:', err);
    res.status(500).json({ success: false, message: 'Failed to send message' });
  }
});

module.exports = router;
