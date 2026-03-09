/**
 * main.js — SHE-GUARD Entry Point
 * ================================
 * Flow:
 *   1. Check if first-time user
 *   2. Show setup screen OR load saved config
 *   3. Request all permissions
 *   4. Activate all triggers (voice, motion, tap)
 *   5. Begin listening mode
 *   6. On trigger → emergency.js takes over
 */

import { saveUserData, loadUserData, isFirstTimeUser } from './js/setup.js';
import { requestAllPermissions }                        from './js/permissions.js';
import { startVoiceTrigger, stopVoiceTrigger }          from './js/voiceTrigger.js';
import { startMotionTrigger, stopMotionTrigger }        from './js/motionTrigger.js';
import { startTapTrigger, stopTapTrigger }              from './js/tapTrigger.js';
import { activateNightMode, deactivateNightMode }       from './js/nightmode.js';
import { triggerEmergency }                             from './js/emergency.js';
import { log }                                          from './js/utils.js';

// ── Global App State ─────────────────────────────────
window.SHEGUARD = {
  user:            null,   // loaded from localStorage
  listening:       true,  // is the app in monitoring mode?
  emergencyActive: false,  // is emergency in progress?
  nightModeOn:     true,
};

// ── Boot ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  log('SHE-GUARD booting…');

  if (isFirstTimeUser()) {
    showSetupScreen();
  } else {
    await bootApp();
  }
});

// ── First-Time Setup ──────────────────────────────────
export function showSetupScreen() {
  document.getElementById('setup-screen').style.display  = 'flex';
  document.getElementById('main-app').style.display      = 'none';

  document.getElementById('setup-submit').addEventListener('click', async () => {
    const name    = document.getElementById('setup-name').value.trim();
    const phone   = document.getElementById('setup-phone').value.trim();
    const keyword = document.getElementById('setup-keyword').value.trim().toLowerCase();
    const night   = document.getElementById('setup-night').checked;

    const contacts = [
      document.getElementById('contact-1').value.trim(),
      document.getElementById('contact-2').value.trim(),
      document.getElementById('contact-3').value.trim(),
    ].filter(Boolean);

    if (!name || !phone || !keyword || contacts.length === 0) {
      showSetupError('Please fill in all required fields.');
      return;
    }

    saveUserData({ name, phone, keyword, contacts, nightMode: night });
    log(`User setup complete: ${name}`);

    await bootApp();
  });
}

// ── Main Boot (after setup or returning user) ─────────
async function bootApp() {
  document.getElementById('setup-screen').style.display = 'none';
  document.getElementById('main-app').style.display     = 'block';

  // 1. Load user config
  window.SHEGUARD.user = loadUserData();
  log(`Welcome back, ${window.SHEGUARD.user.name}`);
  updateUIWithUser(window.SHEGUARD.user);

  // 2. Request all permissions upfront
  const permsGranted = await requestAllPermissions();
  if (!permsGranted) {
    log('Some permissions denied — limited functionality.', 'warning');
  }

  // 3. Activate Night Mode if enabled
  if (window.SHEGUARD.user.nightMode) {
    activateNightMode(onEmergencyTriggered);
    window.SHEGUARD.nightModeOn = true;
  }

  // 4. Bind manual Safety Mode button
  document.getElementById('toggle-safety-btn')?.addEventListener('click', toggleSafetyMode);

  // 5. Bind SOS button
  document.getElementById('sos-btn')?.addEventListener('click', () => {
    onEmergencyTriggered('sos_button');
  });

  log('SHE-GUARD ready. Press "Activate Safety Mode" to begin monitoring.');
}

// ── Toggle Safety Mode ────────────────────────────────
let safetyModeActive = false;

async function toggleSafetyMode() {
  if (safetyModeActive) {
    deactivateTriggers();
    safetyModeActive = false;
    updateSafetyModeUI(false);
    log('Safety Mode deactivated.');
  } else {
    await activateTriggers();
    safetyModeActive = true;
    updateSafetyModeUI(true);
    log('Safety Mode ACTIVATED — all triggers listening.');
  }
}

// ── Activate All Triggers ─────────────────────────────
async function activateTriggers() {
  const { keyword } = window.SHEGUARD.user;
  window.SHEGUARD.listening = true;

  startVoiceTrigger(keyword, onEmergencyTriggered);
  startMotionTrigger(onEmergencyTriggered);
  startTapTrigger(3, onEmergencyTriggered);   // 3 taps = trigger

  log('Triggers active: voice, motion, tap.');
}

// ── Deactivate All Triggers ───────────────────────────
function deactivateTriggers() {
  stopVoiceTrigger();
  stopMotionTrigger();
  stopTapTrigger();
  window.SHEGUARD.listening = false;
}

// ── Emergency Callback ────────────────────────────────
async function onEmergencyTriggered(source) {
  if (window.SHEGUARD.emergencyActive) return;
  window.SHEGUARD.emergencyActive = true;

  log(`🚨 EMERGENCY triggered by: ${source}`);
  deactivateTriggers();

  await triggerEmergency(source, window.SHEGUARD.user);
}

// ── UI Helpers ────────────────────────────────────────
function updateUIWithUser(user) {
  const el = document.getElementById('user-greeting');
  if (el) el.textContent = `Hello, ${user.name}`;
}

function updateSafetyModeUI(active) {
  const btn = document.getElementById('toggle-safety-btn');
  if (!btn) return;
  btn.textContent         = active ? 'DEACTIVATE SAFETY MODE' : 'ACTIVATE SAFETY MODE';
  btn.dataset.active      = active ? 'true' : 'false';
  document.getElementById('mode-status')?.classList.toggle('active', active);
}

function showSetupError(msg) {
  const el = document.getElementById('setup-error');
  if (el) { el.textContent = msg; el.style.display = 'block'; }
}