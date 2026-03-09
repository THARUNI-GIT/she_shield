/**
 * js/sms.js — SMS Alert Module
 * ==============================
 * Primary:  POST to your backend → /api/emergency (Twilio via Node.js)
 * Fallback: Direct Fast2SMS API call from browser
 *
 * Message format:
 *   🚨 EMERGENCY ALERT
 *   [Name] may be in danger.
 *   Location: https://maps.google.com/?q=lat,lng
 *   Please call or contact authorities immediately.
 */

import { log, setStatusBadge }       from './utils.js';
import { buildEmergencyMessage }     from './location.js';
import { loadApiKeys }               from './setup.js';

// ── Send SMS via backend (Twilio) ─────────────────────
export async function sendSMSViaBackend(contacts, message) {
  log(`Sending SMS to ${contacts.length} contact(s) via backend…`, 'info');
  setStatusBadge('sms-badge', 'active', 'SENDING');

  try {
    const res = await fetch('/api/emergency/sms', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts, message }),
    });

    if (!res.ok) throw new Error(`Backend responded ${res.status}`);

    const data = await res.json();
    log(`✅ SMS sent via backend to: ${contacts.join(', ')}`, 'success');
    setStatusBadge('sms-badge', 'done', 'SENT ✓');
    return data;
  } catch (err) {
    log(`Backend SMS failed (${err.message}) — trying Fast2SMS direct…`, 'warning');
    return sendSMSViaFast2SMS(contacts, message);
  }
}

// ── Send SMS via Fast2SMS directly (browser) ─────────
export async function sendSMSViaFast2SMS(contacts, message) {
  const keys    = loadApiKeys();
  const apiKey  = keys.fast2sms || document.getElementById('fast2sms-key')?.value?.trim();

  if (!apiKey) {
    log('No Fast2SMS API key configured.', 'error');
    setStatusBadge('sms-badge', 'error', 'NO KEY');
    throw new Error('Fast2SMS key missing');
  }

  const numbers = contacts.map(c => c.replace(/\D/g, '')).join(',');

  setStatusBadge('sms-badge', 'active', 'SENDING');

  try {
    const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        route:    'q',
        message:  message,
        numbers:  numbers,
        language: 'english',
        flash:    0,
      }),
    });

    const result = await response.json();

    if (result.return === true) {
      log(`✅ Fast2SMS: sent to ${contacts.length} contact(s).`, 'success');
      setStatusBadge('sms-badge', 'done', 'SENT ✓');
      return result;
    } else {
      throw new Error(result.message || 'Fast2SMS returned false');
    }
  } catch (err) {
    log(`SMS failed: ${err.message}`, 'error');
    setStatusBadge('sms-badge', 'error', 'FAILED');
    throw err;
  }
}

// ── Build + send full emergency SMS ───────────────────
export async function sendEmergencySMS(user, location) {
  const { lat, lng }  = location;
  const message       = buildEmergencyMessage(user.name, lat, lng);

  try {
    await sendSMSViaBackend(user.contacts, message);
  } catch (err) {
    // Both backend and direct failed — log for user
    log('All SMS methods failed. Please contact emergency services manually.', 'error');
  }
}

// ── Alert nearest police (via backend) ───────────────
export async function alertPoliceStation(policeInfo, message) {
  if (!policeInfo || !policeInfo.phone) {
    log('No police station contact available.', 'warning');
    return;
  }

  log(`Alerting nearest police: ${policeInfo.name} (${policeInfo.phone})`, 'info');

  try {
    const res = await fetch('/api/emergency/police', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        policePhone: policeInfo.phone,
        policeName:  policeInfo.name,
        message,
      }),
    });
    const data = await res.json();
    log(`Police station alerted: ${policeInfo.name}`, 'success');
    return data;
  } catch (err) {
    log(`Police alert failed: ${err.message}`, 'error');
  }
}