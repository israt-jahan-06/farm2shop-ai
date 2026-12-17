const crypto = require('crypto');

const APPLINK_BASE_URL = (
  process.env.APPLINK_BASE_URL || 'https://api.applink.com.bd'
).replace(/\/+$/, '');

const OTP_TTL_MS = 5 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 3;

const rateLimitStore = new Map();

function getApplinkConfig() {
  const applicationId = (process.env.APPLINK_APPLICATION_ID || '').trim();
  const password = (process.env.APPLINK_PASSWORD || '').trim();
  const sessionSecret = (
    process.env.APPLINK_SESSION_SECRET ||
    password ||
    ''
  ).trim();

  return {
    configured: Boolean(applicationId && password),
    applicationId,
    password,
    sessionSecret,
  };
}

function normalizeBdMsisdn(raw) {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[^\d]/g, '');
  let normalized = digits;

  if (normalized.startsWith('00880')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = `88${normalized}`;
  } else if (normalized.startsWith('1') && normalized.length === 10) {
    normalized = `880${normalized}`;
  }

  if (!/^8801[3-9]\d{8}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

function formatLocalBdPhone(msisdn) {
  const normalized = normalizeBdMsisdn(msisdn);
  if (!normalized) return msisdn;
  return `0${normalized.slice(3)}`;
}

function checkOtpRateLimit(key) {
  const now = Date.now();
  const existing = rateLimitStore.get(key) || [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  recent.push(now);
  rateLimitStore.set(key, recent);
  return true;
}

function getEncryptionKey(secret) {
  return crypto.createHash('sha256').update(secret).digest();
}

function sealOtpSession(payload, secret) {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey(secret);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const json = JSON.stringify({
    ...payload,
    exp: Date.now() + OTP_TTL_MS,
  });
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

function unsealOtpSession(token, secret) {
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const key = getEncryptionKey(secret);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    if (!parsed || typeof parsed.referenceNo !== 'string' || typeof parsed.msisdn !== 'string') {
      return null;
    }
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return { expired: true, ...parsed };
    }
    return parsed;
  } catch {
    return null;
  }
}

function derivePhoneAuthPassword(msisdn, secret) {
  return crypto
    .createHmac('sha256', `ankur-phone-auth:${secret}`)
    .update(msisdn)
    .digest('hex')
    .slice(0, 32);
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = {
  APPLINK_BASE_URL,
  getApplinkConfig,
  normalizeBdMsisdn,
  formatLocalBdPhone,
  checkOtpRateLimit,
  sealOtpSession,
  unsealOtpSession,
  derivePhoneAuthPassword,
  setCorsHeaders,
};
