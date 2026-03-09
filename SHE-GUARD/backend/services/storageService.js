/**
 * backend/services/storageService.js — Evidence Storage
 * ========================================================
 * Uploads audio/video evidence to Firebase Storage.
 * Returns a signed public URL valid for 7 days.
 */

const { getStorage, isReady } = require('../config/firebase');
const path = require('path');

// ── Upload evidence buffer ────────────────────────────
async function uploadEvidence(fileBuffer, originalName, metadata = {}) {
  if (!isReady()) {
    console.warn('[Storage] Firebase not ready — evidence not uploaded.');
    return { url: null, path: null };
  }

  const bucket    = getStorage().bucket();
  const ext       = path.extname(originalName) || '.webm';
  const ts        = Date.now();
  const filePath  = `evidence/${metadata.userId || 'anon'}/${ts}${ext}`;

  const file = bucket.file(filePath);

  await file.save(fileBuffer, {
    metadata: {
      contentType: metadata.mimeType || 'audio/webm',
      metadata: {
        userName:  metadata.userName  || 'unknown',
        location:  metadata.location  || 'unknown',
        timestamp: metadata.timestamp || new Date().toISOString(),
        source:    metadata.source    || 'emergency',
      },
    },
  });

  // Get a signed URL (valid 7 days)
  const [signedUrl] = await file.getSignedUrl({
    action:  'read',
    expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  console.log(`[Storage] Evidence uploaded: ${filePath}`);

  return {
    url:      signedUrl,
    path:     filePath,
    bucket:   bucket.name,
  };
}

// ── Delete evidence file ──────────────────────────────
async function deleteEvidence(filePath) {
  if (!isReady()) return;
  await getStorage().bucket().file(filePath).delete();
}

module.exports = { uploadEvidence, deleteEvidence };