/**
 * backend/services/policeService.js — Police Station Locator
 * =============================================================
 * Uses Google Maps Places API to find nearest police station.
 * Falls back to Overpass (OpenStreetMap) if no Google key.
 */

const axios = require('axios');

const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_API_KEY;
const RADIUS_METERS   = 5000;

// ── Find nearest police stations ─────────────────────
async function findNearestPolice(lat, lng, limit = 3) {
  if (GOOGLE_MAPS_KEY) {
    return findViaGoogleMaps(lat, lng, limit);
  }
  return findViaOverpass(lat, lng, limit);
}

// ── Google Maps Places API ────────────────────────────
async function findViaGoogleMaps(lat, lng, limit) {
  const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json`;

  const res = await axios.get(url, {
    params: {
      location: `${lat},${lng}`,
      radius:   RADIUS_METERS,
      type:     'police',
      key:      GOOGLE_MAPS_KEY,
    },
  });

  if (res.data.status !== 'OK' && res.data.status !== 'ZERO_RESULTS') {
    throw new Error(`Google Maps error: ${res.data.status}`);
  }

  return (res.data.results || []).slice(0, limit).map(place => ({
    name:     place.name,
    address:  place.vicinity,
    lat:      place.geometry?.location?.lat,
    lng:      place.geometry?.location?.lng,
    placeId:  place.place_id,
    phone:    null, // Requires Place Details call
    mapsLink: `https://maps.google.com/?q=${place.geometry?.location?.lat},${place.geometry?.location?.lng}`,
  }));
}

// ── Overpass API (OpenStreetMap) fallback ─────────────
async function findViaOverpass(lat, lng, limit) {
  const query = `
    [out:json][timeout:10];
    (
      node["amenity"="police"](around:${RADIUS_METERS},${lat},${lng});
      way["amenity"="police"](around:${RADIUS_METERS},${lat},${lng});
    );
    out center ${limit};
  `;

  const res = await axios.post(
    'https://overpass-api.de/api/interpreter',
    `data=${encodeURIComponent(query)}`,
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );

  return (res.data.elements || []).map(el => ({
    name:     el.tags?.name       || 'Police Station',
    address:  el.tags?.['addr:full'] || el.tags?.['addr:street'] || 'Address unavailable',
    lat:      el.lat  || el.center?.lat,
    lng:      el.lon  || el.center?.lon,
    phone:    el.tags?.phone || el.tags?.['contact:phone'] || null,
    mapsLink: `https://maps.google.com/?q=${el.lat || el.center?.lat},${el.lon || el.center?.lon}`,
  }));
}

// ── Get place phone via Google Place Details ──────────
async function getPlacePhone(placeId) {
  if (!GOOGLE_MAPS_KEY || !placeId) return null;

  const res = await axios.get(
    'https://maps.googleapis.com/maps/api/place/details/json',
    {
      params: {
        place_id: placeId,
        fields:   'formatted_phone_number,international_phone_number',
        key:      GOOGLE_MAPS_KEY,
      },
    }
  );

  return res.data.result?.international_phone_number
      || res.data.result?.formatted_phone_number
      || null;
}

module.exports = { findNearestPolice, getPlacePhone };