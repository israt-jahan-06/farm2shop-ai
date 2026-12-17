const {
  APPLINK_BASE_URL,
  derivePhoneAuthPassword,
  formatLocalBdPhone,
  getApplinkConfig,
  setCorsHeaders,
  unsealOtpSession,
} = require('../_applink');

async function ensureSupabasePhoneUserConfirmed(authEmail, authPassword, meta) {
  const supabaseUrl = (
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return;
  }

  try {
    await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        email: authEmail,
        password: authPassword,
        email_confirm: true,
        phone_confirm: true,
        user_metadata: meta,
      }),
    });
  } catch {
    // Non-blocking: client will still signInWithPassword / signUp cleanly
  }
}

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
  const otpSessionToken =
    typeof body.otpSessionToken === 'string' ? body.otpSessionToken.trim() : '';
  const otp = typeof body.otp === 'string' ? body.otp.replace(/[^\d]/g, '') : '';

  if (!otpSessionToken || otp.length < 4 || otp.length > 8) {
    return res.status(400).json({
      error: 'Please enter the OTP code sent to your phone.',
    });
  }

  const sessionData = unsealOtpSession(otpSessionToken, config.sessionSecret);
  if (!sessionData) {
    return res.status(400).json({
      statusCode: 'E1855',
      error: 'Invalid OTP session. Please request a new OTP.',
    });
  }
  if (sessionData.expired) {
    return res.status(400).json({
      statusCode: 'E1851',
      error: 'OTP expired. Please request a new OTP.',
    });
  }

  try {
    const upstream = await fetch(`${APPLINK_BASE_URL}/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version: '1.0',
        applicationId: config.applicationId,
        password: config.password,
        referenceNo: sessionData.referenceNo,
        otp,
      }),
    });

    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data) {
      return res.status(502).json({
        error: 'Failed to verify OTP with Applink.',
      });
    }

    if (data.statusCode !== 'S1000') {
      return res.status(400).json({
        ok: false,
        statusCode: data.statusCode || 'E1850',
        error:
          data.statusCode === 'E1850'
            ? 'Incorrect OTP code. Please check and try again.'
            : data.statusCode === 'E1851'
            ? 'OTP has expired. Please request a new code.'
            : data.statusDetail || 'OTP verification failed.',
      });
    }

    const msisdn = sessionData.msisdn;
    const localPhone = formatLocalBdPhone(msisdn);
    const authEmail = `${msisdn}@phone.ankur.local`;
    const authPassword = derivePhoneAuthPassword(msisdn, config.sessionSecret);
    const role = typeof body.role === 'string' ? body.role : 'farmer';

    await ensureSupabasePhoneUserConfirmed(authEmail, authPassword, {
      role,
      phone: localPhone,
      msisdn,
      subscriber_id: data.subscriberId || `tel:${msisdn}`,
    });

    return res.status(200).json({
      ok: true,
      statusCode: 'S1000',
      subscriptionStatus: data.subscriptionStatus || 'REGISTERED',
      subscriberId: data.subscriberId || `tel:${msisdn}`,
      verifiedPhone: msisdn,
      localPhone,
      authEmail,
      authPassword,
    });
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Applink OTP verification failed.',
    });
  }
};
