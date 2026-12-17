import { Platform } from 'react-native';
import { Language, UserRole } from '../types';

declare const process: {
  env: Record<string, string | undefined>;
};

export type ApplinkOtpRequestResult = {
  ok: boolean;
  msisdn?: string;
  localPhone?: string;
  otpSessionToken?: string;
  expiresInSeconds?: number;
  error?: string;
};

export type ApplinkOtpVerifyResult = {
  ok: boolean;
  statusCode?: string;
  subscriberId?: string;
  verifiedPhone?: string;
  localPhone?: string;
  authEmail?: string;
  authPassword?: string;
  error?: string;
};

function getApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return '';
  }
  return 'https://farm2shop-ai.vercel.app';
}

export function normalizeBdMsisdnClient(raw: string): string | null {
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

export function formatLocalBdPhone(raw: string): string {
  const normalized = normalizeBdMsisdnClient(raw);
  if (!normalized) return raw.trim();
  return `0${normalized.slice(3)}`;
}

export async function requestApplinkOtp(
  phone: string,
  lang: Language
): Promise<ApplinkOtpRequestResult> {
  const msisdn = normalizeBdMsisdnClient(phone);
  if (!msisdn) {
    return {
      ok: false,
      error:
        lang === 'bn'
          ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).',
    };
  }

  const endpoint = `${getApiBaseUrl()}/api/applink/otp-request`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: msisdn,
        applicationMetaData: {
          client: Platform.OS === 'web' ? 'WEB' : 'MOBILEAPP',
          device: Platform.OS,
          os: Platform.OS,
          appCode: 'ankur-farm2shop',
        },
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      msisdn?: string;
      localPhone?: string;
      otpSessionToken?: string;
      expiresInSeconds?: number;
      error?: string;
    } | null;

    if (!response.ok || !data?.ok || !data.otpSessionToken) {
      return {
        ok: false,
        error:
          data?.error ||
          (lang === 'bn'
            ? 'OTP পাঠানো যায়নি। আবার চেষ্টা করুন।'
            : 'Could not send OTP. Please try again.'),
      };
    }

    return {
      ok: true,
      msisdn: data.msisdn,
      localPhone: data.localPhone,
      otpSessionToken: data.otpSessionToken,
      expiresInSeconds: data.expiresInSeconds,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : lang === 'bn'
          ? 'নেটওয়ার্ক সমস্যার কারণে OTP পাঠানো যায়নি।'
          : 'Network error sending OTP.',
    };
  }
}

export async function verifyApplinkOtp(params: {
  otpSessionToken: string;
  otp: string;
  role: UserRole;
  lang: Language;
}): Promise<ApplinkOtpVerifyResult> {
  const { otpSessionToken, otp, role, lang } = params;
  const cleanedOtp = otp.replace(/[^\d]/g, '');
  if (cleanedOtp.length < 4) {
    return {
      ok: false,
      error:
        lang === 'bn'
          ? 'আপনার ফোনে আসা OTP কোডটি লিখুন।'
          : 'Enter the OTP code sent to your phone.',
    };
  }

  const endpoint = `${getApiBaseUrl()}/api/applink/otp-verify`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        otpSessionToken,
        otp: cleanedOtp,
        role,
      }),
    });

    const data = (await response.json().catch(() => null)) as ApplinkOtpVerifyResult | null;
    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        statusCode: data?.statusCode,
        error:
          data?.error ||
          (lang === 'bn'
            ? 'OTP যাচাই করা যায়নি। আবার চেষ্টা করুন।'
            : 'OTP verification failed. Please try again.'),
      };
    }

    return data;
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : lang === 'bn'
          ? 'নেটওয়ার্ক সমস্যার কারণে OTP যাচাই করা যায়নি।'
          : 'Network error verifying OTP.',
    };
  }
}
