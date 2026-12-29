/**
 * NeerThikana - Tenant-Landlord Messaging API Routes
 * Strictly authenticated; only conversation participants (or admin) may read/send messages.
 * Never trusts sender_id, sender_role, or sender_name from client request.
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  safeImageUrl,
  createRateLimiter
} = require('../utils/security');

const sendLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many messages sent. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

// GET /api/messages/conversations - List conversations for the authenticated user
router.get('/conversations', (req, res) => {
  try {
    const store = readStore();
    const conversations = getCollection(store, 'conversations');
    const properties = getCollection(store, 'properties');
    const photos = getCollection(store, 'property_photos');
    const users = getCollection(store, 'users');
    const messages = getCollection(store, 'messages');

    const userId = isAdminUser(req.user) ? null : Number(req.user.id);
    const convs = isAdminUser(req.user)
      ? conversations
      : conversations.filter(c => Number(c.tenant_id) === userId || Number(c.landlord_id) === userId);

    const enriched = convs.map(c => {
      const prop = properties.find(p => Number(p.id) === Number(c.property_id)) || {};
      const photo = photos.find(ph => Number(ph.property_id) === Number(c.property_id) && ph.is_cover) ||
                    photos.find(ph => Number(ph.property_id) === Number(c.property_id)) || {};
      const tenant = users.find(u => Number(u.id) === Number(c.tenant_id)) || {};
      const landlord = users.find(u => Number(u.id) === Number(c.landlord_id)) || {};

      const convMessages = messages.filter(m => Number(m.conversation_id) === Number(c.id));
      const lastMsg = convMessages.length > 0 ? convMessages[convMessages.length - 1] : null;
      const unreadCount = isAdminUser(req.user)
        ? 0
        : convMessages.filter(m => !m.is_read && Number(m.sender_id) !== userId).length;

      return {
        id: Number(c.id),
        property_id: Number(c.property_id),
        property_title: prop.title || 'Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_image: safeImageUrl(photo.photo_url),
        tenant_id: Number(c.tenant_id),
        tenant_name: tenant.full_name || 'Tenant',
        landlord_id: Number(c.landlord_id),
        landlord_name: landlord.full_name || 'Landlord',
        last_message: lastMsg ? lastMsg.message_text : 'No messages yet',
        last_message_time: lastMsg ? lastMsg.created_at : c.created_at,
        unread_count: unreadCount
      };
    });

    enriched.sort((a, b) => new Date(b.last_message_time) - new Date(a.last_message_time));

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load conversations.' });
  }
});

// GET /api/messages/conversations/:id - Get conversation history (participants or admin only)
router.get('/conversations/:id', (req, res) => {
  try {
    const convId = parsePositiveInt(req.params.id);
    if (!convId) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }

    const store = readStore();
    const conversations = getCollection(store, 'conversations');
    const conversation = conversations.find(c => Number(c.id) === convId);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation thread not found.' });
    }

    const admin = isAdminUser(req.user);
    const userId = admin ? null : Number(req.user.id);
    const isParticipant = Number(conversation.tenant_id) === userId || Number(conversation.landlord_id) === userId;
    if (!admin && !isParticipant) {
      return res.status(403).json({ success: false, message: 'Forbidden: you are not a participant in this conversation.' });
    }

    const properties = getCollection(store, 'properties');
    const photos = getCollection(store, 'property_photos');
    const users = getCollection(store, 'users');
    const messages = getCollection(store, 'messages');

    const prop = properties.find(p => Number(p.id) === Number(conversation.property_id)) || {};
    const photo = photos.find(ph => Number(ph.property_id) === Number(conversation.property_id) && ph.is_cover) ||
                  photos.find(ph => Number(ph.property_id) === Number(conversation.property_id)) || {};
    const tenant = users.find(u => Number(u.id) === Number(conversation.tenant_id)) || {};
    const landlord = users.find(u => Number(u.id) === Number(conversation.landlord_id)) || {};

    let updated = false;
    if (!admin) {
      messages.forEach(m => {
        if (Number(m.conversation_id) === convId && Number(m.sender_id) !== userId && !m.is_read) {
          m.is_read = true;
          updated = true;
        }
      });
      if (updated) writeStore(store);
    }

    const convMessages = messages
      .filter(m => Number(m.conversation_id) === convId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      .map(m => ({
        id: Number(m.id),
        conversation_id: Number(m.conversation_id),
        sender_id: Number(m.sender_id),
        sender_role: m.sender_role,
        sender_name: m.sender_name || 'User',
        message_text: m.message_text || '',
        is_read: Boolean(m.is_read),
        created_at: m.created_at
      }));

    res.json({
      success: true,
      data: {
        conversation: {
          id: Number(conversation.id),
          property_id: Number(conversation.property_id),
          property_title: prop.title || 'Rental Flat',
          property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
          property_image: safeImageUrl(photo.photo_url),
          tenant_id: Number(conversation.tenant_id),
          tenant_name: tenant.full_name || 'Tenant',
          tenant_phone: tenant.phone || '',
          landlord_id: Number(conversation.landlord_id),
          landlord_name: landlord.full_name || 'Landlord',
          landlord_phone: landlord.phone || ''
        },
        messages: convMessages
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load conversation.' });
  }
});

// POST /api/messages/send - Send message as authenticated user (participants or admin only)
router.post('/send', sendLimiter, (req, res) => {
  try {
    const messageText = sanitizeString(req.body.message_text, 2000);
    if (!messageText) {
      return res.status(400).json({ success: false, message: 'Message text cannot be empty.' });
    }

    const store = readStore();
    const conversations = getCollection(store, 'conversations');
    const messages = getCollection(store, 'messages');
    const properties = getCollection(store, 'properties');

    const admin = isAdminUser(req.user);
    const senderId = admin ? 0 : Number(req.user.id);
    const convIdParam = req.body.conversation_id ? parsePositiveInt(req.body.conversation_id) : null;
    const propIdParam = req.body.property_id ? parsePositiveInt(req.body.property_id) : null;

    if (req.body.conversation_id && !convIdParam) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }
    if (req.body.property_id && !propIdParam) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    let conversation = null;

    if (convIdParam) {
      conversation = conversations.find(c => Number(c.id) === convIdParam);
      if (!conversation) {
        return res.status(404).json({ success: false, message: 'Conversation not found.' });
      }
      const isParticipant = Number(conversation.tenant_id) === senderId || Number(conversation.landlord_id) === senderId;
      if (!admin && !isParticipant) {
        return res.status(403).json({ success: false, message: 'Forbidden: you are not a participant in this conversation.' });
      }
    } else if (propIdParam) {
      const prop = properties.find(p => Number(p.id) === propIdParam);
      if (!prop) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const landlordId = Number(prop.landlord_id);
      if (admin) {
        return res.status(400).json({ success: false, message: 'Admin must specify an existing conversation_id.' });
      }
      if (landlordId === senderId) {
        return res.status(400).json({ success: false, message: 'You cannot start a conversation with yourself.' });
      }
      // Demo users may only message landlords? Actually a demo tenant messaging a property owner
      // creates a thread whose participant IDs are the demo tenant and the property's landlord.
      // That never exposes other tenants' threads.
      conversation = conversations.find(c =>
        Number(c.property_id) === propIdParam &&
        Number(c.tenant_id) === senderId &&
        Number(c.landlord_id) === landlordId
      );
      if (!conversation) {
        conversation = {
          id: nextId(conversations),
          property_id: propIdParam,
          tenant_id: senderId,
          landlord_id: landlordId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        conversations.push(conversation);
      }
    } else {
      return res.status(400).json({ success: false, message: 'Please provide conversation_id or property_id.' });
    }

    const senderRole = admin
      ? 'admin'
      : (Number(conversation.landlord_id) === senderId ? 'landlord' : 'tenant');

    const newMsg = {
      id: nextId(messages),
      conversation_id: Number(conversation.id),
      sender_id: senderId,
      sender_role: senderRole,
      sender_name: req.user.full_name || 'User',
      message_text: messageText,
      is_read: false,
      created_at: new Date().toISOString()
    };

    messages.push(newMsg);
    conversation.updated_at = newMsg.created_at;
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully.',
      data: newMsg,
      conversation_id: Number(conversation.id)
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to send message.' });
  }
});

module.exports = router;
