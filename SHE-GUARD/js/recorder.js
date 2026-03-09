/**
 * js/recorder.js — Evidence Recorder
 * =====================================
 * Records audio + optional video via MediaRecorder API.
 * Provides:
 *  - startAudioRecording()
 *  - startVideoRecording()
 *  - stopRecording()
 *  - getRecordingBlob()
 *  - uploadRecording(blob) → backend
 */

import { log, setStatusBadge, timestamp } from './utils.js';

let _mediaRecorder  = null;
let _audioChunks    = [];
let _stream         = null;
let _recordingBlob  = null;
let _recordings     = [];
let _vizAnimFrame   = null;
let _audioCtx       = null;

// ── Start audio recording ─────────────────────────────
export async function startAudioRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    log('MediaRecorder not supported.', 'error');
    setStatusBadge('recording-badge', 'error', 'N/A');
    throw new Error('Recording not supported');
  }

  try {
    _stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    _initMediaRecorder(_stream);

    setStatusBadge('recording-badge', 'active', 'REC ●');
    document.getElementById('recording-val')?.setAttribute('data-text', 'Recording…');
    document.getElementById('recording-panel')?.style.setProperty('display', 'block');

    startVisualizer(_stream);
    log('🎙 Audio recording started.', 'success');
    return true;
  } catch (err) {
    log(`Recording failed: ${err.message}`, 'error');
    setStatusBadge('recording-badge', 'error', 'DENIED');
    throw err;
  }
}

// ── Start video+audio recording ───────────────────────
export async function startVideoRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    log('Camera not available.', 'error');
    return false;
  }

  try {
    _stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    _initMediaRecorder(_stream);
    log('📹 Video recording started.', 'success');
    return true;
  } catch (err) {
    log(`Video recording failed — falling back to audio only.`, 'warning');
    return startAudioRecording();
  }
}

// ── Internal MediaRecorder setup ──────────────────────
function _initMediaRecorder(stream) {
  _audioChunks = [];
  const mime   = _getSupportedMime();

  _mediaRecorder = new MediaRecorder(stream, mime ? { mimeType: mime } : {});

  _mediaRecorder.ondataavailable = (e) => {
    if (e.data?.size > 0) _audioChunks.push(e.data);
  };

  _mediaRecorder.onstop = () => {
    _finalizeRecording();
  };

  _mediaRecorder.start(500); // 500ms chunks
}

// ── Stop recording ────────────────────────────────────
export function stopRecording() {
  if (_mediaRecorder?.state !== 'inactive') {
    _mediaRecorder?.stop();
  }
  stopVisualizer();

  _stream?.getTracks().forEach(t => t.stop());
  log('Recording stopped.', 'info');
}

// ── Finalize and store blob ───────────────────────────
function _finalizeRecording() {
  if (_audioChunks.length === 0) return;

  const mime         = _getSupportedMime() || 'audio/webm';
  _recordingBlob     = new Blob(_audioChunks, { type: mime });
  const url          = URL.createObjectURL(_recordingBlob);
  const name         = `evidence-${timestamp()}.webm`;

  _recordings.push({ blob: _recordingBlob, url, name, createdAt: new Date() });

  setStatusBadge('recording-badge', 'done', 'SAVED ✓');
  renderRecordingsList();

  log(`Recording saved (${(_recordingBlob.size / 1024).toFixed(1)} KB).`, 'success');
}

// ── Get latest blob ───────────────────────────────────
export function getRecordingBlob() {
  return _recordingBlob;
}

// ── Upload recording to backend ───────────────────────
export async function uploadRecording(blob, metadata = {}) {
  if (!blob) {
    log('No recording blob to upload.', 'warning');
    return null;
  }

  const formData = new FormData();
  formData.append('recording', blob, `evidence-${timestamp()}.webm`);
  formData.append('meta',      JSON.stringify(metadata));

  try {
    const res = await fetch('/api/upload-recording', {
      method: 'POST',
      body:   formData,
    });
    const data = await res.json();
    log(`Recording uploaded: ${data.url || 'success'}`, 'success');
    return data;
  } catch (err) {
    log(`Upload failed: ${err.message}`, 'error');
    return null;
  }
}

// ── Download latest recording ─────────────────────────
export function downloadRecording() {
  const latest = _recordings[_recordings.length - 1];
  if (!latest) { alert('No recording available.'); return; }

  const a      = document.createElement('a');
  a.href       = latest.url;
  a.download   = latest.name;
  a.click();
}

// ── Render list in UI ─────────────────────────────────
function renderRecordingsList() {
  const list = document.getElementById('recordings-list');
  if (!list) return;

  list.innerHTML = _recordings.map((r, i) => `
    <div class="recording-item">
      <span class="rec-name">📼 Recording ${i + 1} (${(r.blob.size/1024).toFixed(0)} KB)</span>
      <a href="${r.url}" download="${r.name}">⬇ Download</a>
    </div>
  `).join('');
}

// ── Audio Visualizer ──────────────────────────────────
export function startVisualizer(stream) {
  const canvas = document.getElementById('viz-canvas');
  if (!canvas) return;

  const ctx    = canvas.getContext('2d');
  canvas.width  = canvas.offsetWidth  * (window.devicePixelRatio || 1);
  canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1);

  _audioCtx    = new (window.AudioContext || window.webkitAudioContext)();
  const source = _audioCtx.createMediaStreamSource(stream);
  const analyser = _audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);

  const bufLen = analyser.frequencyBinCount;
  const data   = new Uint8Array(bufLen);

  function draw() {
    _vizAnimFrame = requestAnimationFrame(draw);
    analyser.getByteTimeDomainData(data);

    ctx.fillStyle = '#0f0f1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.lineWidth   = 2;
    ctx.strokeStyle = '#ff2244';
    ctx.shadowColor = '#ff2244';
    ctx.shadowBlur  = 6;
    ctx.beginPath();

    const step = canvas.width / bufLen;
    let x = 0;
    for (let i = 0; i < bufLen; i++) {
      const y = (data[i] / 128) * (canvas.height / 2);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      x += step;
    }
    ctx.stroke();
  }
  draw();
}

export function stopVisualizer() {
  if (_vizAnimFrame) { cancelAnimationFrame(_vizAnimFrame); _vizAnimFrame = null; }
  if (_audioCtx)     { _audioCtx.close(); _audioCtx = null; }
}

// ── Supported MIME ────────────────────────────────────
function _getSupportedMime() {
  const types = ['audio/webm;codecs=opus','audio/webm','audio/ogg','audio/mp4'];
  return types.find(t => MediaRecorder.isTypeSupported?.(t)) || '';
}