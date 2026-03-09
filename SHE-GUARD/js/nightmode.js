/**
 * js/nightmode.js — Night Safety Mode 🌙
 * ========================================
 * When enabled:
 *  - Continuous voice + motion monitoring
 *  - Periodic location ping (every 5 min)
 *  - Inactivity check (no phone movement for N min → alert)
 *  - Auto-trigger on abnormal motion patterns
 *
 * Designed to run passively in background.
 */

import { startVoiceTrigger, stopVoiceTrigger }   from './voiceTrigger.js';
import { startMotionTrigger, stopMotionTrigger,
         checkInactivity }                       from './motionTrigger.js';
import { getCurrentLocation, startLiveTracking } from './location.js';
import { log }                                   from './utils.js';

const CHECK_INTERVAL_MS    = 5 * 60 * 1000;  // 5 minutes
const INACTIVITY_LIMIT_MS  = 10 * 60 * 1000; // 10 minutes

let _nightActive       = false;
let _checkTimer        = null;
let _emergencyCallback = null;

// ── Activate Night Mode ───────────────────────────────
export function activateNightMode(onEmergency) {
  if (_nightActive) return;

  _nightActive       = true;
  _emergencyCallback = onEmergency;

  log('🌙 Night Safety Mode ACTIVATED.', 'success');
  updateNightModeUI(true);

  // Start triggers
  const keyword = window.SHEGUARD?.user?.keyword || 'help me';
  startVoiceTrigger(keyword,  _onTrigger);
  startMotionTrigger(          _onTrigger);

  // Start location pre-fetch for faster emergency response
  getCurrentLocation().catch(() => {});
  startLiveTracking(() => {});

  // Periodic safety checks
  _checkTimer = setInterval(() => {
    _periodicSafetyCheck();
  }, CHECK_INTERVAL_MS);

  // Show night mode indicator
  document.getElementById('night-indicator')?.style.setProperty('display', 'flex');
}

// ── Deactivate Night Mode ─────────────────────────────
export function deactivateNightMode() {
  if (!_nightActive) return;

  _nightActive = false;
  clearInterval(_checkTimer);
  _checkTimer = null;

  stopVoiceTrigger();
  stopMotionTrigger();

  updateNightModeUI(false);
  document.getElementById('night-indicator')?.style.setProperty('display', 'none');

  log('🌙 Night Safety Mode deactivated.', 'info');
}

// ── Periodic check ────────────────────────────────────
function _periodicSafetyCheck() {
  if (!_nightActive) return;

  log('🌙 Night Mode: running periodic safety check…', 'info');

  // Check inactivity
  checkInactivity(() => {
    log('🌙 Night Mode: INACTIVITY detected — auto-triggering emergency!', 'emergency');
    _onTrigger('night_inactivity');
  });

  // Refresh location
  getCurrentLocation().catch(() => {});
}

// ── Internal trigger handler ──────────────────────────
function _onTrigger(source) {
  if (!_nightActive) return;
  deactivateNightMode();
  _emergencyCallback?.(`night_mode_${source}`);
}

// ── UI ────────────────────────────────────────────────
function updateNightModeUI(active) {
  const card = document.getElementById('night-mode-card');
  card?.classList.toggle('active', active);

  const state = document.getElementById('night-mode-state');
  if (state) state.textContent = active ? 'Active 🌙' : 'Off';

  const toggle = document.getElementById('night-mode-toggle');
  if (toggle) {
    toggle.textContent = active ? 'DEACTIVATE' : 'ACTIVATE';
    toggle.classList.toggle('on', active);
  }
}

// ── Public toggle (from UI button) ───────────────────
export function toggleNightMode(onEmergency) {
  if (_nightActive) {
    deactivateNightMode();
  } else {
    activateNightMode(onEmergency);
  }
}