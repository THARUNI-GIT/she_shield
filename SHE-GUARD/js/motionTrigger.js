/**
 * js/motionTrigger.js — Shake & Fall Trigger
 * =============================================
 * Analyses motion data from motion.js:
 *  - SHAKE: rapid oscillation > threshold
 *  - FREE FALL: very low total acceleration
 *  - SUDDEN IMPACT: spike after fall
 *
 * Calls triggerCallback('phone_shake') or ('phone_fall') when detected.
 */

import { startMotionMonitor, stopMotionMonitor } from './motion.js';
import { log, setStatusBadge }                   from './utils.js';

// ── Tunable thresholds ────────────────────────────────
const SHAKE_THRESHOLD   = 18;    // m/s² delta to count as shake
const SHAKE_COUNT_REQ   = 3;     // shakes needed to trigger
const SHAKE_WINDOW_MS   = 1500;  // within this time window
const FALL_THRESHOLD    = 2;     // m/s² total accel → freefall
const INACTIVE_MINUTES  = 5;     // for Night Mode inactive check

let _triggerCallback = null;
let _triggered       = false;
let _lastAccel       = null;
let _shakeTimes      = [];       // timestamps of recent shakes
let _lastActivityTs  = Date.now();

// ── Start motion trigger ──────────────────────────────
export function startMotionTrigger(onTrigger) {
  _triggerCallback = onTrigger;
  _triggered       = false;
  _shakeTimes      = [];
  _lastAccel       = null;

  startMotionMonitor(analyseMotion);

  log('Motion trigger active (shake + fall detection).', 'success');
  document.getElementById('shake-state')?.setAttribute('data-state', 'monitoring');
}

// ── Stop motion trigger ───────────────────────────────
export function stopMotionTrigger() {
  stopMotionMonitor();
  _triggered = false;
  document.getElementById('shake-state')?.setAttribute('data-state', 'idle');
  document.getElementById('shake-fill')?.style.setProperty('width', '0%');
}

// ── Core analysis function ────────────────────────────
function analyseMotion({ x, y, z }) {
  if (_triggered) return;

  const now   = Date.now();
  const total = Math.sqrt(x * x + y * y + z * z);

  // ── Update shake meter UI ─────────────────────────
  if (_lastAccel) {
    const dx    = Math.abs(x - _lastAccel.x);
    const dy    = Math.abs(y - _lastAccel.y);
    const dz    = Math.abs(z - _lastAccel.z);
    const delta = Math.sqrt(dx*dx + dy*dy + dz*dz);

    // Visual meter
    const fillPct = Math.min((delta / SHAKE_THRESHOLD) * 100, 100);
    const fill    = document.getElementById('shake-fill');
    if (fill) fill.style.width = fillPct + '%';

    // ── SHAKE detection ───────────────────────────
    if (delta > SHAKE_THRESHOLD) {
      _shakeTimes.push(now);
      _lastActivityTs = now;

      // Keep only times within window
      _shakeTimes = _shakeTimes.filter(t => now - t < SHAKE_WINDOW_MS);

      log(`Shake detected (delta: ${delta.toFixed(1)}) [${_shakeTimes.length}/${SHAKE_COUNT_REQ}]`, 'warning');

      if (_shakeTimes.length >= SHAKE_COUNT_REQ) {
        fire('phone_shake', `Shake intensity ${delta.toFixed(1)} m/s²`);
        return;
      }
    }
  }

  // ── FREEFALL detection (total accel near zero) ──
  if (total < FALL_THRESHOLD && total > 0) {
    log(`Possible freefall (total accel: ${total.toFixed(2)} m/s²)`, 'warning');
    // We need a follow-up impact spike to confirm
    _lastAccel = { x, y, z, wasFalling: true, fallTime: now };
    return;
  }

  // ── IMPACT after fall ─────────────────────────────
  if (_lastAccel?.wasFalling && total > 25) {
    const dt = now - _lastAccel.fallTime;
    if (dt < 800) {
      // Impact within 800ms of fall = dropped/slammed
      fire('phone_fall', `Fall+impact detected (impact: ${total.toFixed(1)} m/s²)`);
      return;
    }
  }

  _lastAccel      = { x, y, z, wasFalling: false };
  _lastActivityTs = now;
}

// ── Fire trigger ──────────────────────────────────────
function fire(source, reason) {
  if (_triggered) return;
  _triggered = true;
  log(`📳 MOTION TRIGGER FIRED — ${reason}`, 'emergency');
  stopMotionMonitor();
  _triggerCallback?.(source);
}

// ── Check for inactivity (Night Mode use) ────────────
export function checkInactivity(onInactive) {
  const elapsed = Date.now() - _lastActivityTs;
  if (elapsed > INACTIVE_MINUTES * 60 * 1000) {
    log(`Inactivity detected (${(elapsed/60000).toFixed(1)} min)`, 'warning');
    onInactive?.();
  }
}

// ── Reset (after emergency dismissed) ────────────────
export function resetMotionTrigger() {
  _triggered  = false;
  _shakeTimes = [];
  _lastAccel  = null;
}