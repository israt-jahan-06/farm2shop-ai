const {
  APPLINK_BASE_URL,
  checkOtpRateLimit,
  formatLocalBdPhone,
  getApplinkConfig,
  normalizeBdMsisdn,
  sealOtpSession,
  setCorsHeaders,
} = require('../_applink');

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const config = getApplinkConfig();
  if (!config.configured) {
    return res.status(503).json({
      error:
        'Applink credentials (APPLINK_APPLICATION_ID, APPLINK_PASSWORD) are not configured on the server.',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const msisdn = normalizeBdMsisdn(body.phone);
  if (!msisdn) {
    return res.status(400).json({
      error: 'Invalid Bangladesh mobile number. Use 01XXXXXXXXX or +8801XXXXXXXXX.',
    });
  }

  const clientIp =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '') || 'unknown';

  if (!checkOtpRateLimit(`msisdn:${msisdn}`) || !checkOtpRateLimit(`ip:${clientIp}`)) {
    return res.status(429).json({
      error: 'Too many OTP requests. Please wait a minute before trying again.',
    });
  }

  const appMeta =
    body.applicationMetaData && typeof body.applicationMetaData === 'object'
      ? body.applicationMetaData
      : {
          client: 'MOBILEAPP',
          device: 'Mobile',
          os: 'android',
          appCode: 'ankur-farm2shop',
        };

  try {
    const upstream = await fetch(`${APPLINK_BASE_URL}/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version: '1.0',
        applicationId: config.applicationId,
        password: config.password,
        subscriberId: `tel:${msisdn}`,
        ...(process.env.APPLINK_APPLICATION_HASH
          ? { applicationHash: process.env.APPLINK_APPLICATION_HASH.trim() }
          : {}),
        applicationMetaData: appMeta,
      }),
    });

    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data) {
      return res.status(502).json({
        error: 'Failed to reach Applink OTP service.',
      });
    }

    if (data.statusCode !== 'S1000' || !data.referenceNo) {
      return res.status(400).json({
        ok: false,
        statusCode: data.statusCode || 'UNKNOWN',
        error: data.statusDetail || 'Applink OTP request was not accepted.',
      });
    }

    const otpSessionToken = sealOtpSession(
      {
        referenceNo: String(data.referenceNo),
        msisdn,
        attempts: 0,
      },
      config.sessionSecret
    );

    return res.status(200).json({
      ok: true,
      statusCode: 'S1000',
      msisdn,
      localPhone: formatLocalBdPhone(msisdn),
      otpSessionToken,
      expiresInSeconds: 300,
    });
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Applink OTP request failed.',
    });
  }
};
