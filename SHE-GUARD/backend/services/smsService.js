/**
 * backend/services/smsService.js — SMS Service
 * ===============================================
 * Sends emergency SMS to multiple contacts via Twilio.
 * Falls back to Fast2SMS if Twilio not configured.
 */

const twilio = require('../config/twilio');
const axios  = require('axios');

// ── Send emergency SMS to all contacts ───────────────
async function sendEmergencyToContacts(contacts, message) {
  if (!Array.isArray(contacts) || contacts.length === 0) {
    throw new Error('No contacts provided');
  }

  const results = await Promise.allSettled(
    contacts.map(number => sendOne(number, message))
  );

  const sent   = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;

  console.log(`[SMS] Sent: ${sent}, Failed: ${failed} / ${contacts.length}`);

  return { sent, failed, total: contacts.length };
}

// ── Send to one number ────────────────────────────────
async function sendOne(to, body) {
  // Normalize: add country code if missing
  const normalized = normalizePhone(to);

  if (twilio.isReady()) {
    return twilio.sendSMS(normalized, body);
  }

  // Fallback: Fast2SMS (India)
  return sendFast2SMS(normalized, body);
}

// ── Fast2SMS fallback ─────────────────────────────────
async function sendFast2SMS(number, message) {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) throw new Error('Neither Twilio nor Fast2SMS configured');

  const cleaned = number.replace(/\D/g, '').slice(-10); // last 10 digits

  const res = await axios.post(
    'https://www.fast2sms.com/dev/bulkV2',
    {
      route:    'q',
      message:  message,
      numbers:  cleaned,
      language: 'english',
      flash:    0,
    },
    {
      headers: {
        authorization:  apiKey,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!res.data.return) throw new Error(res.data.message || 'Fast2SMS error');
  return res.data;
}

// ── Normalize phone number ────────────────────────────
function normalizePhone(number) {
  const digits = number.replace(/\D/g, '');

  // Already has country code
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('1'))  return `+${digits}`;
  if (digits.startsWith('+'))                           return number;

  // Assume India (+91) for 10-digit numbers
  if (digits.length === 10) return `+91${digits}`;

  return `+${digits}`;
}

module.exports = { sendEmergencyToContacts, sendOne };