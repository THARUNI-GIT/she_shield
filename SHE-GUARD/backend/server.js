/**
 * backend/server.js — SHE-GUARD Backend
 * ========================================
 * Express.js server powering:
 *  - SMS alerts via Twilio
 *  - Police station lookup via Google Maps
 *  - Evidence upload via Firebase Storage
 *  - User profile + emergency log storage via Firebase Firestore
 *  - JWT authentication
 *  - Rate limiting
 */

require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const rateLimit    = require('express-rate-limit');
const multer       = require('multer');
const path         = require('path');

// Routes
const authRoutes      = require('./routes/auth');
const setupRoutes     = require('./routes/setup');
const emergencyRoutes = require('./routes/emergency');
const uploadRoutes    = require('./routes/upload');
const policeRoutes    = require('./routes/police');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Security middleware ───────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // allow CDN scripts
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
}));

// ── Body parsers ──────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Rate limiting ─────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max:      100,
  message:  { error: 'Too many requests, please try again later.' },
});

const emergencyLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 min
  max:      5,           // max 5 emergency calls per minute per IP
  message:  { error: 'Emergency rate limit reached.' },
  skip:     (req) => process.env.NODE_ENV === 'development',
});

app.use(globalLimiter);

// ── Static frontend ───────────────────────────────────
app.use(express.static(path.join(__dirname, '..')));

// ── API Routes ────────────────────────────────────────
app.use('/api/auth',      authRoutes);
app.use('/api/setup',     setupRoutes);
app.use('/api/emergency', emergencyLimiter, emergencyRoutes);
app.use('/api/upload',    uploadRoutes);
app.use('/api/police',    policeRoutes);

// ── Health check ─────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:  'ok',
    service: 'SHE-GUARD Backend',
    time:    new Date().toISOString(),
  });
});

// ── 404 handler ───────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ── Error handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.stack);
  res.status(500).json({ error: 'Internal server error', detail: err.message });
});

// ── Start ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════╗
  ║  SHE-GUARD Backend running       ║
  ║  http://localhost:${PORT}           ║
  ╚══════════════════════════════════╝
  `);
});

module.exports = app;