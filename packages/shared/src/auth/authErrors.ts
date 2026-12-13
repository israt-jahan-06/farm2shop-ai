import { Language, UserRole } from '../types';

const ROLE_LABELS: Record<Language, Record<UserRole, string>> = {
  bn: {
    farmer: 'কৃষক',
    buyer: 'দোকানদার / ক্রেতা',
    rider: 'ডেলিভারি চালক',
  },
  en: {
    farmer: 'Farmer',
    buyer: 'Buyer / Shop',
    rider: 'Delivery Rider',
  },
};

export function getRoleLabel(role: UserRole, lang: Language): string {
  return ROLE_LABELS[lang][role];
}

export function getMissingConfigError(lang: Language): string {
  if (lang === 'bn') {
    return 'Supabase কনফিগার করা হয়নি। EXPO_PUBLIC_SUPABASE_URL এবং EXPO_PUBLIC_SUPABASE_ANON_KEY সেট করুন।';
  }
  return 'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.';
}

export function getRoleMismatchError(
  accountRole: UserRole,
  expectedRole: UserRole,
  lang: Language
): string {
  const actual = getRoleLabel(accountRole, lang);
  const expected = getRoleLabel(expectedRole, lang);
  if (lang === 'bn') {
    return `এই অ্যাকাউন্টটি "${actual}" হিসেবে নিবন্ধিত। অনুগ্রহ করে একটি "${expected}" অ্যাকাউন্ট দিয়ে লগ ইন করুন।`;
  }
  return `This account is registered as a ${actual}. Please log in with a ${expected} account.`;
}

export function getEmailConfirmationNotice(email: string, lang: Language): string {
  if (lang === 'bn') {
    return `অ্যাকাউন্ট তৈরি হয়েছে! ${email} ইমেইলে পাঠানো ভেরিফিকেশন লিংক নিশ্চিত করে লগ ইন করুন।`;
  }
  return `Account created! Please check ${email} to verify your email address, then log in.`;
}

export function formatAuthError(rawMessage: string | undefined, lang: Language): string {
  const msg = (rawMessage ?? '').trim();
  const lower = msg.toLowerCase();

  if (!msg) {
    return lang === 'bn'
      ? 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।'
      : 'Something went wrong. Please try again.';
  }

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return lang === 'bn'
      ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।'
      : 'Invalid email or password.';
  }

  if (lower.includes('email not confirmed')) {
    return lang === 'bn'
      ? 'লগ ইন করার আগে আপনার ইমেইল ঠিকানা যাচাই করুন।'
      : 'Please verify your email address before logging in.';
  }

  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered') ||
    lower.includes('already exists')
  ) {
    return lang === 'bn'
      ? 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগ ইন করুন।'
      : 'An account with this email already exists. Please log in instead.';
  }

  if (lower.includes('password should be at least') || lower.includes('weak_password')) {
    return lang === 'bn'
      ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
      : 'Password must be at least 6 characters long.';
  }

  if (lower.includes('unable to validate email') || lower.includes('invalid format')) {
    return lang === 'bn'
      ? 'সঠিক ইমেইল ঠিকানা দিন।'
      : 'Please enter a valid email address.';
  }

  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return lang === 'bn'
      ? 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
      : 'Too many attempts. Please wait a moment and try again.';
  }

  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return lang === 'bn'
      ? 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      : 'Network error. Please check your internet connection and try again.';
  }

  return msg;
}
