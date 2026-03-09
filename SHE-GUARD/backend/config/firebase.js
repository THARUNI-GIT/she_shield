/**
 * backend/config/firebase.js — Firebase Admin SDK
 * ==================================================
 * Initializes Firebase Admin for:
 *  - Firestore (user data + emergency logs)
 *  - Storage (audio/video evidence uploads)
 */

const admin = require('firebase-admin');

let _db      = null;
let _storage = null;
let _initialized = false;

function initFirebase() {
  if (_initialized) return;

  // Option A: Service account JSON file
  // Option B: Environment variable (recommended for production)
  let credential;

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    // Production: set the full JSON as an env var
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    credential = admin.credential.cert(serviceAccount);
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    // Local dev: point to service account file
    credential = admin.credential.applicationDefault();
  } else {
    console.warn('[Firebase] No credentials — Firestore/Storage unavailable.');
    return;
  }

  admin.initializeApp({
    credential,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET, // e.g. "sheguard.appspot.com"
  });

  _db          = admin.firestore();
  _storage     = admin.storage();
  _initialized = true;

  console.log('[Firebase] Initialized ✓');
}

// Call init on first import
initFirebase();

module.exports = {
  getDb()      { return _db; },
  getStorage() { return _storage; },
  isReady()    { return _initialized; },
};