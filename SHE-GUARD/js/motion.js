/**
 * js/motion.js — Device Motion Wrapper
 * =======================================
 * Raw accelerometer access via DeviceMotion API.
 * motionTrigger.js uses this to detect shake/fall.
 */

import { log } from './utils.js';

let _motionCb     = null;
let _isMonitoring = false;

// ── Start motion monitoring ───────────────────────────
export function startMotionMonitor(onMotion) {
  if (!window.DeviceMotionEvent) {
    log('DeviceMotion not supported.', 'warning');
    return false;
  }

  _motionCb     = onMotion;
  _isMonitoring = true;

  window.addEventListener('devicemotion', _handleMotion);
  log('Motion monitoring started.', 'success');
  return true;
}

// ── Stop motion monitoring ────────────────────────────
export function stopMotionMonitor() {
  window.removeEventListener('devicemotion', _handleMotion);
  _isMonitoring = false;
  _motionCb     = null;
  log('Motion monitoring stopped.');
}

// ── Internal handler ──────────────────────────────────
function _handleMotion(event) {
  if (!_isMonitoring || !_motionCb) return;

  const accel = event.accelerationIncludingGravity;
  if (!accel) return;

  _motionCb({
    x:         accel.x ?? 0,
    y:         accel.y ?? 0,
    z:         accel.z ?? 0,
    interval:  event.interval,
  });
}