/**
 * backend/controllers/emergencyController.js
 * =============================================
 * Handles POST /api/emergency
 * Orchestrates: SMS + police alert + evidence log
 */

const { sendEmergencyToContacts }    = require('../services/smsService');
const { findNearestPolice,
        getPlacePhone }              = require('../services/policeService');
const EmergencyLog                   = require('../models/EmergencyLog');

// ── POST /api/emergency ───────────────────────────────
async function handleEmergency(req, res) {
  const {
    userId, userName, source,
    lat, lng, contacts,
  } = req.body;

  if (!contacts || contacts.length === 0) {
    return res.status(400).json({ error: 'No contacts provided' });
  }

  const mapsLink = lat && lng
    ? `https://maps.google.com/?q=${lat},${lng}`
    : 'Location unavailable';

  const message =
    `🚨 EMERGENCY ALERT\n\n` +
    `${userName || 'A user'} may be in danger.\n\n` +
    `📍 Location: ${mapsLink}\n\n` +
    `Live tracking enabled. Please call or contact authorities immediately.`;

  // Run SMS + police lookup in parallel
  const [smsResult, policeStations] = await Promise.allSettled([
    sendEmergencyToContacts(contacts, message),
    lat && lng ? findNearestPolice(lat, lng) : Promise.resolve([]),
  ]);

  const smsSent    = smsResult.status    === 'fulfilled';
  const policeList = policeStations.status === 'fulfilled' ? policeStations.value : [];
  const nearestPolice = policeList[0] || null;

  // Alert nearest police (if has phone number)
  let policeAlertResult = null;
  if (nearestPolice) {
    // Try to enrich with phone via Google if placeId available
    if (nearestPolice.placeId && !nearestPolice.phone) {
      nearestPolice.phone = await getPlacePhone(nearestPolice.placeId).catch(() => null);
    }
    // Send SMS to police station if phone available
    if (nearestPolice.phone) {
      policeAlertResult = await sendEmergencyToContacts(
        [nearestPolice.phone],
        `🚔 POLICE ALERT: Emergency reported near your station.\n\n${message}`
      ).catch(err => ({ error: err.message }));
    }
  }

  // Log emergency to Firestore
  const log = await EmergencyLog.create({
    userId:    userId || 'anonymous',
    userName:  userName || 'Unknown',
    source:    source   || 'unknown',
    lat, lng,  mapsLink,
    contacts,
    smsSent,
    policeInfo:   nearestPolice,
    policeAlerted: !!policeAlertResult && !policeAlertResult.error,
  });

  res.json({
    success:      true,
    logId:        log?.id,
    mapsLink,
    sms: {
      sent:   smsResult.value?.sent    || 0,
      failed: smsResult.value?.failed  || 0,
    },
    police: {
      found:    policeList.length,
      nearest:  nearestPolice ? { name: nearestPolice.name, mapsLink: nearestPolice.mapsLink } : null,
      alerted:  !!policeAlertResult && !policeAlertResult.error,
    },
  });
}

// ── POST /api/emergency/sms (SMS only) ───────────────
async function sendSMS(req, res) {
  const { contacts, message } = req.body;

  if (!contacts || !message) {
    return res.status(400).json({ error: 'contacts and message required' });
  }

  const result = await sendEmergencyToContacts(contacts, message);
  res.json({ success: true, ...result });
}

// ── POST /api/emergency/police ────────────────────────
async function alertPolice(req, res) {
  const { policePhone, policeName, message } = req.body;

  if (!policePhone || !message) {
    return res.status(400).json({ error: 'policePhone and message required' });
  }

  try {
    await sendEmergencyToContacts([policePhone], `🚔 POLICE ALERT: ${message}`);
    res.json({ success: true, alerted: policeName || policePhone });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { handleEmergency, sendSMS, alertPolice };