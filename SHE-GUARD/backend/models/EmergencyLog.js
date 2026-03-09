/**
 * backend/models/EmergencyLog.js — Emergency Log Model
 * ======================================================
 * Firestore collection: "emergency_logs"
 * One document per emergency event.
 */

const { getDb } = require('../config/firebase');

const COLLECTION = 'emergency_logs';

module.exports = {

  // ── Create a new emergency log ────────────────────
  async create(data) {
    const db  = getDb();
    const doc = {
      userId:        data.userId       || 'anonymous',
      userName:      data.userName     || 'Unknown',
      source:        data.source       || 'unknown',       // 'voice_keyword' | 'phone_shake' | 'sos_tap'
      location: {
        lat:         data.lat          || null,
        lng:         data.lng          || null,
        mapsLink:    data.mapsLink     || null,
      },
      contactsAlerted: data.contacts   || [],
      policeAlerted:   data.policeInfo || null,
      recordingUrl:    data.recordingUrl || null,
      smsSent:         data.smsSent    || false,
      dismissed:       false,
      createdAt:       new Date(),
    };

    if (!db) {
      // Fallback: log to console in dev
      console.log('[EmergencyLog] (no DB)', JSON.stringify(doc, null, 2));
      return { id: 'local_' + Date.now(), ...doc };
    }

    const ref = await db.collection(COLLECTION).add(doc);
    return { id: ref.id, ...doc };
  },

  // ── Mark as dismissed (user said "I am safe") ─────
  async dismiss(logId) {
    const db = getDb();
    if (!db) return;
    await db.collection(COLLECTION).doc(logId).update({
      dismissed:   true,
      dismissedAt: new Date(),
    });
  },

  // ── Get recent logs for a user ────────────────────
  async getRecentByUser(userId, limit = 10) {
    const db = getDb();
    if (!db) return [];
    const snap = await db.collection(COLLECTION)
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
};