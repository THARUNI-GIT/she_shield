/**
 * backend/config/twilio.js — Twilio Client
 * ===========================================
 * Exports a configured Twilio client for SMS/calls.
 */

const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken  = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_FROM_NUMBER;  // e.g. "+12015551234"

if (!accountSid || !authToken || !fromNumber) {
  console.warn('[Twilio] Missing credentials — SMS will not work in production.');
}

const client = (accountSid && authToken)
  ? twilio(accountSid, authToken)
  : null;

module.exports = {
  client,
  fromNumber,

  isReady() {
    return !!client;
  },

  // Convenience: send one SMS
  async sendSMS(to, body) {
    if (!client) throw new Error('Twilio not configured');
    return client.messages.create({ body, from: fromNumber, to });
  },

  // Convenience: make a call (read a TwiML message)
  async makeCall(to, twimlUrl) {
    if (!client) throw new Error('Twilio not configured');
    return client.calls.create({ url: twimlUrl, from: fromNumber, to });
  },
};