/**
 * js/setup.js — User Data Persistence
 * =====================================
 * Save / load user profile from localStorage.
 * First-time detection logic.
 */

const STORAGE_KEY = 'sheguard_user';

// ── Check if first-time user ──────────────────────────
export function isFirstTimeUser() {
  return !localStorage.getItem(STORAGE_KEY);
}

// ── Save user data to localStorage ───────────────────
export function saveUserData(data) {
  const payload = {
    name:      data.name,
    phone:     data.phone,
    keyword:   data.keyword.trim().toLowerCase(),
    contacts:  data.contacts,   // array of phone strings
    nightMode: data.nightMode ?? false,
    apiKeys: {
      fast2sms:       data.fast2smsKey   ?? '',
      elevenlabsKey:  data.elevenlabsKey ?? '',
      elevenlabsVoice:data.elevenlabsVoice ?? '21m00Tcm4TlvDq8ikWAM',
    },
    setupAt: new Date().toISOString(),
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

// ── Load user data ────────────────────────────────────
export function loadUserData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); }
  catch (e) { return null; }
}

// ── Update a single field ─────────────────────────────
export function updateUserField(field, value) {
  const data = loadUserData() || {};
  data[field] = value;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ── Clear all data (reset) ────────────────────────────
export function clearUserData() {
  localStorage.removeItem(STORAGE_KEY);
}

// ── Save API keys separately ──────────────────────────
export function saveApiKeys(keys) {
  const data = loadUserData() || {};
  data.apiKeys = { ...data.apiKeys, ...keys };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ── Load API keys ─────────────────────────────────────
export function loadApiKeys() {
  const data = loadUserData();
  return data?.apiKeys ?? {};
}