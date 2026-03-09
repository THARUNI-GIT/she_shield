/**
 * js/emergency.js — Emergency Mode Orchestrator
 * ================================================
 * Called by main.js when any trigger fires.
 * Executes ALL emergency actions in parallel:
 *
 *  1. Get GPS location
 *  2. Start audio recording
 *  3. Send SMS to all contacts
 *  4. Alert nearest police station
 *  5. Play AI / TTS voice alert
 *  6. Upload evidence to backend
 *  7. Show emergency UI overlay
 *  8. Start live tracking
 */

import { getCurrentLocation, startLiveTracking, findNearestPlace,
         buildEmergencyMessage, buildMapsLink }   from './location.js';
import { startAudioRecording, stopRecording,
         getRecordingBlob, uploadRecording }       from './recorder.js';
import { sendEmergencySMS, alertPoliceStation }    from './sms.js';
import { log, setStatusBadge, playBeep }           from './utils.js';

// ── Main entry point ──────────────────────────────────
export async function triggerEmergency(source, user) {
  log(`🚨 EMERGENCY MODE — triggered by: ${source}`, 'emergency');

  // Show emergency overlay immediately
  showEmergencyOverlay(source);
  playBeep(880, 1.2, 0.4);
  document.body.classList.add('emergency-mode');

  // Step 1: Get location (needed for everything else)
  let location = null;
  try {
    addOverlayAction('loc',  '📍', 'Getting location…');
    location = await getCurrentLocation();
    updateOverlayAction('loc', 'done', `📍 Location acquired`);
    log(`Location: ${buildMapsLink(location.lat, location.lng)}`, 'success');
  } catch (err) {
    updateOverlayAction('loc', 'error', '📍 Location failed');
    log(`Location error: ${err.message}`, 'error');
  }

  // Run remaining actions in parallel
  await Promise.allSettled([
    _doRecording(),
    _doSMS(user, location),
    _doPoliceAlert(user, location),
    _doVoiceAlert(),
    _doEvidenceUpload(user, location),
  ]);

  // Start live tracking
  if (location) {
    startLiveTracking(loc => {
      document.getElementById('tracking-val')?.setAttribute(
        'data-text',
        `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`
      );
    });
    addOverlayAction('track', '🗺️', 'Live tracking enabled');
    log('Live location tracking started.', 'success');
  }

  log('All emergency actions complete.', 'success');
  postEmergencyNotification(user);
}

// ── Step: Audio Recording ─────────────────────────────
async function _doRecording() {
  addOverlayAction('rec', '🎙️', 'Starting recording…');
  try {
    await startAudioRecording();
    updateOverlayAction('rec', 'done', '🎙️ Recording evidence');
  } catch (err) {
    updateOverlayAction('rec', 'error', '🎙️ Recording failed');
  }
}

// ── Step: SMS to contacts ─────────────────────────────
async function _doSMS(user, location) {
  addOverlayAction('sms', '📱', 'Sending SMS alerts…');
  try {
    if (!location) throw new Error('No location available');
    await sendEmergencySMS(user, location);
    updateOverlayAction('sms', 'done', `📱 SMS sent to ${user.contacts.length} contact(s)`);
  } catch (err) {
    updateOverlayAction('sms', 'error', '📱 SMS failed');
  }
}

// ── Step: Police Alert ────────────────────────────────
async function _doPoliceAlert(user, location) {
  addOverlayAction('police', '🚔', 'Finding police station…');
  try {
    if (!location) throw new Error('No location');
    const stations = await findNearestPlace('police', location.lat, location.lng);

    if (stations.length === 0) {
      updateOverlayAction('police', 'error', '🚔 No police station found nearby');
      return;
    }

    const nearest = stations[0];
    const message = buildEmergencyMessage(user.name, location.lat, location.lng);

    updateOverlayAction('police', 'active', `🚔 Alerting: ${nearest.name}…`);
    await alertPoliceStation(nearest, message);
    updateOverlayAction('police', 'done', `🚔 Police alerted: ${nearest.name}`);
  } catch (err) {
    updateOverlayAction('police', 'error', `🚔 Police alert failed`);
    log(`Police alert error: ${err.message}`, 'error');
  }
}

// ── Step: Voice Alert ─────────────────────────────────
async function _doVoiceAlert() {
  addOverlayAction('voice', '🔊', 'Playing voice alert…');
  try {
    const alertText = 'Emergency alert activated. Your location has been shared with trusted contacts. Help is on the way. Stay calm and stay safe.';
    await playVoiceAlert(alertText);
    updateOverlayAction('voice', 'done', '🔊 Voice alert played');
  } catch (err) {
    updateOverlayAction('voice', 'error', '🔊 Voice alert failed');
  }
}

// ── Step: Upload Evidence ─────────────────────────────
async function _doEvidenceUpload(user, location) {
  // Wait a few seconds for some recording data
  await new Promise(r => setTimeout(r, 5000));
  addOverlayAction('upload', '☁️', 'Uploading evidence…');
  try {
    const blob = getRecordingBlob();
    if (blob) {
      await uploadRecording(blob, {
        user:     user.name,
        location: location ? buildMapsLink(location.lat, location.lng) : 'unknown',
        timestamp: new Date().toISOString(),
      });
      updateOverlayAction('upload', 'done', '☁️ Evidence uploaded');
    } else {
      updateOverlayAction('upload', 'warning', '☁️ No recording yet');
    }
  } catch (err) {
    updateOverlayAction('upload', 'error', '☁️ Upload failed');
  }
}

// ── Voice alert with ElevenLabs or TTS fallback ───────
async function playVoiceAlert(text) {
  const user   = window.SHEGUARD?.user;
  const apiKey = user?.apiKeys?.elevenlabsKey || document.getElementById('elevenlabs-key')?.value?.trim();
  const voiceId = user?.apiKeys?.elevenlabsVoice || '21m00Tcm4TlvDq8ikWAM';

  if (apiKey) {
    try {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
          'xi-api-key':    apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_monolingual_v1',
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      });
      if (!res.ok) throw new Error(`ElevenLabs ${res.status}`);
      const blob  = await res.blob();
      const audio = new Audio(URL.createObjectURL(blob));
      await audio.play();
      log('ElevenLabs voice alert played.', 'success');
      return;
    } catch (err) {
      log(`ElevenLabs failed (${err.message}) — using TTS.`, 'warning');
    }
  }

  // Browser TTS fallback
  if (window.speechSynthesis) {
    const utter  = new SpeechSynthesisUtterance(text);
    utter.rate   = 0.9;
    utter.volume = 1.0;
    window.speechSynthesis.speak(utter);
    log('Browser TTS voice alert played.', 'success');
  }
}

// ── Browser Push Notification ─────────────────────────
function postEmergencyNotification(user) {
  if (Notification.permission === 'granted') {
    new Notification('🚨 SHE-GUARD Emergency', {
      body: `Emergency activated for ${user.name}. SMS sent to ${user.contacts.length} contact(s).`,
      icon: '/assets/icon.png',
    });
  }
}

// ── Emergency Overlay UI ──────────────────────────────
function showEmergencyOverlay(source) {
  const overlay = document.getElementById('emergency-overlay');
  if (overlay) {
    overlay.style.display = 'flex';
    document.getElementById('emergency-source')?.setAttribute(
      'data-text',
      `Triggered by: ${source.replace(/_/g, ' ').toUpperCase()}`
    );
  }
}

let _overlayActions = {};

function addOverlayAction(id, icon, label) {
  const container = document.getElementById('emergency-actions');
  if (!container) return;

  if (_overlayActions[id]) return; // already added

  const el = document.createElement('div');
  el.id        = `ea-${id}`;
  el.className = 'emergency-action-item running';
  el.innerHTML = `<span class="ea-icon">${icon}</span><span class="ea-label">${label}</span>`;
  container.appendChild(el);
  _overlayActions[id] = el;
}

function updateOverlayAction(id, status, label) {
  const el = _overlayActions[id] || document.getElementById(`ea-${id}`);
  if (!el) return;
  el.className = `emergency-action-item ${status}`;
  el.querySelector('.ea-label')?.setAttribute('data-text', label);
  el.querySelector('.ea-label').textContent = label;
}

// ── Dismiss emergency (user pressed "I am safe") ──────
export function dismissEmergency() {
  document.getElementById('emergency-overlay')?.style.setProperty('display', 'none');
  document.body.classList.remove('emergency-mode');
  stopRecording();
  _overlayActions = {};

  log('Emergency dismissed. You marked yourself safe.', 'success');
  window.SHEGUARD.emergencyActive = false;
}