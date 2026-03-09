/**
 * js/utils.js — Shared Utilities
 * ================================
 * Logging, time helpers, DOM shortcuts
 */

// ── Activity Logger ───────────────────────────────────
export function log(message, type = 'info') {
  const now  = new Date();
  const time = now.toTimeString().split(' ')[0];

  // Console
  const styles = {
    info:      'color: #00aaff',
    success:   'color: #00ff88',
    warning:   'color: #ffaa00',
    error:     'color: #ff2244',
    emergency: 'color: #ff2244; font-weight: bold',
  };
  console.log(`%c[${time}] ${message}`, styles[type] || styles.info);

  // DOM log panel (if present)
  const logList = document.getElementById('log-list');
  if (logList) {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span class="log-time">${time}</span><span class="log-msg">${escapeHtml(message)}</span>`;
    logList.insertBefore(entry, logList.firstChild);
    // Keep max 100 entries
    while (logList.children.length > 100) logList.removeChild(logList.lastChild);
  }
}

// ── Status Badge Updater ──────────────────────────────
export function setStatusBadge(badgeId, cls, text) {
  const el = document.getElementById(badgeId);
  if (!el) return;
  el.className   = `status-badge ${cls}`;
  el.textContent = text;
}

// ── HTML Escape ───────────────────────────────────────
export function escapeHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(str ?? '')));
  return d.innerHTML;
}

// ── Timestamp ─────────────────────────────────────────
export function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

// ── Sleep ─────────────────────────────────────────────
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Show / Hide element ───────────────────────────────
export function show(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'block';
}

export function hide(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

// ── Play alert beep (Web Audio API) ──────────────────
export function playBeep(freq = 880, duration = 0.5, volume = 0.3) {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.warn('Beep failed:', e);
  }
}