/**
 * js/voice.js — Web Speech API Wrapper
 * =======================================
 * Low-level continuous speech recognition.
 * voiceTrigger.js uses this to detect the keyword.
 */

import { log } from './utils.js';

let _recognition    = null;
let _isListening    = true;
let _onResultCb     = null;
let _shouldRestart  = true;

// ── Start continuous recognition ─────────────────────
export function startListening(onResult) {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    log('Speech Recognition not supported in this browser.', 'error');
    return false;
  }

  _onResultCb    = onResult;
  _shouldRestart = true;

  _recognition = new SpeechRecognition();
  _recognition.continuous     = true;
  _recognition.interimResults = true;
  _recognition.lang           = 'en-IN';
  _recognition.maxAlternatives = 3;

  _recognition.onstart = () => {
    _isListening = true;
    updateWaveBars(true);
    log('Voice recognition started.', 'success');
  };

  _recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      // Collect all alternatives
      const transcripts = [];
      for (let a = 0; a < event.results[i].length; a++) {
        transcripts.push(event.results[i][a].transcript.toLowerCase().trim());
      }
      if (typeof _onResultCb === 'function') {
        _onResultCb(transcripts, event.results[i].isFinal);
      }
    }
  };

  _recognition.onerror = (event) => {
    const ignorable = ['no-speech', 'audio-capture', 'aborted'];
    if (!ignorable.includes(event.error)) {
      log(`Speech error: ${event.error}`, 'error');
    }
    _isListening = false;
  };

  _recognition.onend = () => {
    _isListening = false;
    updateWaveBars(false);
    // Auto-restart if still supposed to be listening
    if (_shouldRestart) {
      setTimeout(() => {
        try { _recognition?.start(); } catch (e) {}
      }, 400);
    }
  };

  try {
    _recognition.start();
    return true;
  } catch (e) {
    log('Could not start speech recognition: ' + e.message, 'error');
    return false;
  }
}

// ── Stop recognition ──────────────────────────────────
export function stopListening() {
  _shouldRestart = false;
  _isListening   = false;
  if (_recognition) {
    _recognition.onend = null;
    _recognition.stop();
    _recognition = null;
  }
  updateWaveBars(false);
  log('Voice recognition stopped.');
}

// ── Is currently listening ────────────────────────────
export function isListening() {
  return _isListening;
}

// ── Animate wave bars in UI ───────────────────────────
function updateWaveBars(active) {
  document.getElementById('wave-bars')?.classList.toggle('listening', active);
}