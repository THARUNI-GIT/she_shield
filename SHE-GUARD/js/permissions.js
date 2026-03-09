/**
 * js/permissions.js — Browser Permission Manager
 * =================================================
 * Requests: Geolocation, Microphone, Camera, Motion, Notifications
 * Returns true if critical permissions (mic + location) are granted.
 */

import { log, setStatusBadge } from './utils.js';

export const PERMISSIONS = {
  location:     { granted: false, critical: true  },
  microphone:   { granted: false, critical: true  },
  camera:       { granted: false, critical: false },
  motion:       { granted: false, critical: false },
  notification: { granted: false, critical: false },
};

// ── Request All Permissions ───────────────────────────
export async function requestAllPermissions() {
  log('Requesting permissions…');

  await Promise.allSettled([
    requestLocation(),
    requestMicrophone(),
    requestCamera(),
    requestMotion(),
    requestNotifications(),
  ]);

  const critical = PERMISSIONS.location.granted && PERMISSIONS.microphone.granted;
  renderPermissionStatus();
  return critical;
}

// ── Geolocation ───────────────────────────────────────
async function requestLocation() {
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      log('Geolocation not supported.', 'warning');
      return resolve(false);
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        PERMISSIONS.location.granted = true;
        log('Location permission granted.', 'success');
        resolve(true);
      },
      err => {
        log(`Location denied: ${err.message}`, 'error');
        resolve(false);
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  });
}

// ── Microphone ────────────────────────────────────────
async function requestMicrophone() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(t => t.stop()); // release immediately
    PERMISSIONS.microphone.granted = true;
    log('Microphone permission granted.', 'success');
    return true;
  } catch (err) {
    log(`Microphone denied: ${err.message}`, 'error');
    return false;
  }
}

// ── Camera ────────────────────────────────────────────
async function requestCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach(t => t.stop());
    PERMISSIONS.camera.granted = true;
    log('Camera permission granted.', 'success');
    return true;
  } catch (err) {
    log(`Camera denied (non-critical): ${err.message}`, 'warning');
    return false;
  }
}

// ── Device Motion (iOS 13+ needs explicit request) ────
async function requestMotion() {
  if (!window.DeviceMotionEvent) {
    log('DeviceMotion not supported.', 'warning');
    return false;
  }

  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    // iOS 13+
    try {
      const result = await DeviceMotionEvent.requestPermission();
      PERMISSIONS.motion.granted = result === 'granted';
      log(`Motion permission: ${result}`, PERMISSIONS.motion.granted ? 'success' : 'warning');
      return PERMISSIONS.motion.granted;
    } catch (err) {
      log('Motion permission request failed.', 'warning');
      return false;
    }
  } else {
    // Android / desktop — always available
    PERMISSIONS.motion.granted = true;
    log('Motion permission available (Android).', 'success');
    return true;
  }
}

// ── Push Notifications ────────────────────────────────
async function requestNotifications() {
  if (!('Notification' in window)) {
    log('Notifications not supported.', 'warning');
    return false;
  }
  const result = await Notification.requestPermission();
  PERMISSIONS.notification.granted = result === 'granted';
  log(`Notification permission: ${result}`, result === 'granted' ? 'success' : 'warning');
  return result === 'granted';
}

// ── Render permission status chips in UI ──────────────
function renderPermissionStatus() {
  const container = document.getElementById('permission-status');
  if (!container) return;

  container.innerHTML = Object.entries(PERMISSIONS).map(([name, p]) => `
    <div class="perm-chip ${p.granted ? 'granted' : 'denied'}">
      <span>${p.granted ? '✓' : '✗'}</span>
      <span>${name}</span>
    </div>
  `).join('');
}