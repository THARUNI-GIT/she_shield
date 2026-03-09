/**
 * js/triggers.js — Trigger Registry & Coordinator
 * ==================================================
 * Central hub that manages all triggers.
 * main.js imports this to start/stop everything at once.
 * Each trigger calls the shared onEmergency callback.
 */

import { startVoiceTrigger,  stopVoiceTrigger  } from './voiceTrigger.js';
import { startMotionTrigger, stopMotionTrigger } from './motionTrigger.js';
import { startTapTrigger,    stopTapTrigger    } from './tapTrigger.js';
import { log }                                   from './utils.js';

let _emergencyCallback = null;
let _active            = false;

// ── Start all triggers ────────────────────────────────
export function startAllTriggers(keyword, onEmergency) {
  if (_active) return;

  _emergencyCallback = onEmergency;
  _active            = true;

  startVoiceTrigger(keyword,  _onTrigger);
  startMotionTrigger(          _onTrigger);
  startTapTrigger(3,           _onTrigger);

  log('All triggers activated.', 'success');
  updateTriggersUI(true);
}

// ── Stop all triggers ─────────────────────────────────
export function stopAllTriggers() {
  stopVoiceTrigger();
  stopMotionTrigger();
  stopTapTrigger();

  _active = false;
  log('All triggers deactivated.');
  updateTriggersUI(false);
}

// ── Internal fire handler (prevents double-fire) ─────
let _fired = false;

function _onTrigger(source) {
  if (_fired) return;
  _fired = true;

  log(`Trigger fired: ${source}`, 'emergency');
  stopAllTriggers();
  _emergencyCallback?.(source);
}

// ── Reset (for re-activation) ─────────────────────────
export function resetTriggers() {
  _fired  = false;
  _active = false;
}

// ── Update UI state chips ─────────────────────────────
function updateTriggersUI(active) {
  ['voice-card', 'shake-card', 'tap-card'].forEach(id => {
    document.getElementById(id)?.classList.toggle('active', active);
  });
  const statusEl = document.getElementById('mode-status');
  if (statusEl) statusEl.textContent = active ? 'MONITORING' : 'STANDBY';
}