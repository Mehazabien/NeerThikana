/**
 * NeerThikana - SMS OTP Provider Abstraction
 * Returns false for isSmsConfigured() unless a real SMS gateway is configured
 * via environment variables. Never logs or returns OTP codes.
 */

function getSmsConfig() {
  const provider = (process.env.SMS_PROVIDER || '').trim().toLowerCase();
  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID || '';
    const token = process.env.TWILIO_AUTH_TOKEN || '';
    const from = process.env.TWILIO_FROM_NUMBER || '';
    if (sid && token && from) {
      return { provider: 'twilio', sid, token, from };
    }
  }
  if (provider === 'webhook') {
    const url = process.env.SMS_WEBHOOK_URL || '';
    const apiKey = process.env.SMS_WEBHOOK_API_KEY || '';
    if (url && url.startsWith('https://') && apiKey) {
      return { provider: 'webhook', url, apiKey };
    }
  }
  return null;
}

function isSmsConfigured() {
  return getSmsConfig() !== null;
}

async function sendSmsOtp(phone, code) {
  const cfg = getSmsConfig();
  if (!cfg) {
    throw new Error('SMS provider is not configured');
  }

  const messageText = `Your NeerThikana verification code is ${code}. It expires in 5 minutes. Do not share this code.`;

  if (cfg.provider === 'twilio') {
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.sid)}/Messages.json`;
    const body = new URLSearchParams({
      To: phone.startsWith('+') ? phone : `+88${phone}`,
      From: cfg.from,
      Body: messageText
    });
    const auth = Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64');
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: body.toString()
    });
    if (!resp.ok) {
      throw new Error('SMS gateway delivery failed');
    }
    return true;
  }

  if (cfg.provider === 'webhook') {
    const resp = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ to: phone, message: messageText })
    });
    if (!resp.ok) {
      throw new Error('SMS gateway delivery failed');
    }
    return true;
  }

  throw new Error('Unsupported SMS provider');
}

module.exports = {
  isSmsConfigured,
  sendSmsOtp
};
