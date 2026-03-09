/**
 * js/location.js — Location Module
 * ===================================
 * - Get current GPS coordinates
 * - Generate Google Maps share link
 * - Start continuous live tracking
 * - Find nearest police/hospital (via Overpass API)
 */

import { log, setStatusBadge } from './utils.js';

// ── Internal state ────────────────────────────────────
let _currentLocation   = null;
let _trackingWatchId   = null;
let _locationCallbacks = [];

// ── Get current location (one-time) ──────────────────
export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (_currentLocation) return resolve(_currentLocation);

    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      pos => {
        _currentLocation = {
          lat:      pos.coords.latitude,
          lng:      pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        };
        log(`Location acquired: ${_currentLocation.lat.toFixed(5)}, ${_currentLocation.lng.toFixed(5)}`, 'success');
        setStatusBadge('location-badge', 'done', 'ACQUIRED');
        resolve(_currentLocation);
      },
      err => {
        log(`Location error: ${err.message}`, 'error');
        setStatusBadge('location-badge', 'error', 'DENIED');
        reject(err);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

// ── Get cached location (no wait) ────────────────────
export function getCachedLocation() {
  return _currentLocation;
}

// ── Build Google Maps link ────────────────────────────
export function buildMapsLink(lat, lng) {
  return `https://maps.google.com/?q=${lat},${lng}`;
}

// ── Build emergency message ───────────────────────────
export function buildEmergencyMessage(userName, lat, lng) {
  const link = buildMapsLink(lat, lng);
  return (
    `🚨 EMERGENCY ALERT\n\n` +
    `${userName} may be in danger.\n\n` +
    `📍 Location: ${link}\n\n` +
    `Live tracking enabled. Please call or contact authorities immediately.`
  );
}

// ── Start live location tracking ──────────────────────
export function startLiveTracking(onUpdate) {
  if (_trackingWatchId !== null) return; // already tracking

  if (!navigator.geolocation) {
    log('Live tracking unavailable.', 'warning');
    return;
  }

  _trackingWatchId = navigator.geolocation.watchPosition(
    pos => {
      _currentLocation = {
        lat:      pos.coords.latitude,
        lng:      pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        timestamp: pos.timestamp,
      };
      if (typeof onUpdate === 'function') onUpdate(_currentLocation);

      // Notify all registered callbacks
      _locationCallbacks.forEach(cb => cb(_currentLocation));
    },
    err => log(`Tracking error: ${err.message}`, 'error'),
    { enableHighAccuracy: true, maximumAge: 5000 }
  );

  log('Live location tracking started.', 'success');
}

// ── Stop live tracking ────────────────────────────────
export function stopLiveTracking() {
  if (_trackingWatchId !== null) {
    navigator.geolocation.clearWatch(_trackingWatchId);
    _trackingWatchId = null;
    log('Live tracking stopped.');
  }
}

// ── Register a location update callback ──────────────
export function onLocationUpdate(callback) {
  _locationCallbacks.push(callback);
}

// ── Find nearest place via Overpass API ───────────────
// type: 'police' | 'hospital'
export async function findNearestPlace(type, lat, lng, radiusMeters = 3000) {
  const tagMap = {
    police:   `["amenity"="police"]`,
    hospital: `["amenity"="hospital"]`,
  };

  const tag    = tagMap[type] || `["amenity"="${type}"]`;
  const query  = `
    [out:json][timeout:10];
    node${tag}(around:${radiusMeters},${lat},${lng});
    out 5;
  `;

  try {
    const res  = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body:   `data=${encodeURIComponent(query)}`,
    });
    const data = await res.json();

    return (data.elements || []).map(el => ({
      name:    el.tags?.name || `Nearest ${type}`,
      lat:     el.lat,
      lng:     el.lon,
      phone:   el.tags?.phone || el.tags?.['contact:phone'] || '',
      mapsLink: buildMapsLink(el.lat, el.lon),
    }));
  } catch (err) {
    log(`Overpass API error (${type}): ${err.message}`, 'error');
    return [];
  }
}