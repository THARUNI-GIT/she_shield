/**
 * backend/models/User.js — User Data Model
 * ===========================================
 * Firestore collection: "users"
 * Key: userId (JWT sub or phone hash)
 */

const { getDb } = require('../config/firebase');

const COLLECTION = 'users';

module.exports = {

  // ── Create or update user ────────────────────────
  async upsert(userId, data) {
    const db  = getDb();
    if (!db) return null;

    const doc = {
      name:      data.name,
      phone:     data.phone,
      keyword:   data.keyword,
      contacts:  data.contacts || [],
      nightMode: data.nightMode || false,
      updatedAt: new Date(),
    };

    await db.collection(COLLECTION).doc(userId).set(doc, { merge: true });
    return { id: userId, ...doc };
  },

  // ── Get user by ID ────────────────────────────────
  async getById(userId) {
    const db  = getDb();
    if (!db) return null;

    const snap = await db.collection(COLLECTION).doc(userId).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  },

  // ── Update contacts ───────────────────────────────
  async updateContacts(userId, contacts) {
    const db = getDb();
    if (!db) return null;

    await db.collection(COLLECTION).doc(userId).update({ contacts });
    return contacts;
  },
};