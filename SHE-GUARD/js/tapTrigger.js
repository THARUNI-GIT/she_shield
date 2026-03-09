/**
 * js/tapTrigger.js — Rapid Tap Trigger
 * =======================================
 * Detects N quick taps anywhere on the screen.
 * Default: 3 taps within 1.5 seconds → emergency.
 *
 * Works on mobile (touchstart) and desktop (click).
 */

import { log } from './utils.js';

let _tapCount        = 0;
let _tapTimer        = null;
let _tapTarget       = null;   // DOM element to listen on (default: document)
let _requiredTaps    = 3;
let _windowMs        = 1500;
let _triggerCallback = null;
let _active          = false;

// ── Start tap trigger ─────────────────────────────────
export function startTapTrigger(requiredTaps = 3, onTrigger, targetElement = null) {
  _requiredTaps    = requiredTaps;
  _triggerCallback = onTrigger;
  _tapTarget       = targetElement || document.getElementById('sos-btn') || document;
  _active          = true;
  _tapCount        = 0;

  _tapTarget.addEventListener('touchstart', _handleTap, { passive: true });
  _tapTarget.addEventListener('click',      _handleTap);

  log(`Tap trigger active (${_requiredTaps} taps required).`, 'success');
}

// ── Stop tap trigger ──────────────────────────────────
export function stopTapTrigger() {
  _active = false;
  clearTimeout(_tapTimer);
  _tapCount = 0;

  if (_tapTarget) {
    _tapTarget.removeEventListener('touchstart', _handleTap);
    _tapTarget.removeEventListener('click',      _handleTap);
  }

  updateSOSCounter(0);
}

// ── Handle tap event ──────────────────────────────────
function _handleTap(event) {
  if (!_active) return;

  // Prevent double-fire from both touchstart + click
  if (event.type === 'click' && event.sourceCapabilities?.firesTouchEvents) return;

  _tapCount++;

  log(`Tap ${_tapCount}/${_requiredTaps}`, 'info');
  updateSOSCounter(_tapCount);

  // Visual feedback
  pulseSOS();

  if (_tapCount >= _requiredTaps) {
    // Trigger!
    clearTimeout(_tapTimer);
    _active   = false;
    _tapCount = 0;
    log(`👆 TAP TRIGGER FIRED — ${_requiredTaps} taps detected`, 'emergency');
    updateSOSCounter(0);
    _triggerCallback?.('sos_tap');
  } else {
    // Reset counter if too slow
    clearTimeout(_tapTimer);
    _tapTimer = setTimeout(() => {
      _tapCount = 0;
      updateSOSCounter(0);
    }, _windowMs);
  }
}

// ── UI: counter badge on SOS button ──────────────────
function updateSOSCounter(count) {
  const counter = document.getElementById('sos-counter');
  if (!counter) return;
  counter.textContent = count > 0 ? count : '';
  counter.style.opacity = count > 0 ? '1' : '0';
}

// ── UI: pulse animation ───────────────────────────────
function pulseSOS() {
  const btn = document.getElementById('sos-btn');
  if (!btn) return;
  btn.classList.add('tap-pulse');
  setTimeout(() => btn.classList.remove('tap-pulse'), 200);
}