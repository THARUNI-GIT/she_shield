/**
 * js/voiceTrigger.js — Voice Keyword Trigger
 * =============================================
 * Listens continuously for the user's secret keyword.
 * When detected → calls triggerCallback('voice_keyword').
 *
 * Also detects fallback phrases: "help me", "bachao", "danger"
 */

import { startListening, stopListening } from './voice.js';
import { log }                           from './utils.js';

const FALLBACK_PHRASES = [
  'help me', 'help', 'i am in danger', 'danger',
  'bachao', 'emergency', 'save me', 'madad karo',
];

let _triggerCallback = null;
let _userKeyword     = '';
let _triggered       = false;

// ── Start voice trigger ───────────────────────────────
export function startVoiceTrigger(keyword, onTrigger) {
  _userKeyword     = keyword.trim().toLowerCase();
  _triggerCallback = onTrigger;
  _triggered       = false;

  const started = startListening(handleTranscripts);

  if (started) {
    log(`Voice trigger active — keyword: "${_userKeyword}"`, 'success');
    document.getElementById('voice-status')?.setAttribute('data-state', 'listening');
  }
}

// ── Stop voice trigger ────────────────────────────────
export function stopVoiceTrigger() {
  stopListening();
  _triggered = false;
  document.getElementById('voice-status')?.setAttribute('data-state', 'idle');
}

// ── Handle incoming transcripts ───────────────────────
function handleTranscripts(transcripts, isFinal) {
  if (_triggered) return;

  for (const text of transcripts) {
    log(`Voice heard: "${text}"`, 'info');

    // 1. Check user's custom keyword
    if (_userKeyword && text.includes(_userKeyword)) {
      fire(`Custom keyword detected: "${_userKeyword}"`);
      return;
    }

    // 2. Check fallback phrases
    for (const phrase of FALLBACK_PHRASES) {
      if (text.includes(phrase)) {
        fire(`Fallback phrase detected: "${phrase}"`);
        return;
      }
    }
  }
}

function fire(reason) {
  if (_triggered) return;
  _triggered = true;
  log(`🎙 VOICE TRIGGER FIRED — ${reason}`, 'emergency');
  stopListening();
  _triggerCallback?.('voice_keyword');
}