import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  Sprout,
  User,
  Volume2,
} from 'lucide-react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  AuthActionResult,
  AuthMode,
  cardShadow,
  COLORS,
  Language,
  LanguageToggle,
  SignInInput,
  SignUpInput,
  useLiveLocation,
} from '@krishi/shared';

type VoiceRegistrationScreenProps = {
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  onChangeLang: (lang: Language) => void;
  onSpeak: (text: string) => void;
  onSignIn: (input: SignInInput) => Promise<AuthActionResult>;
  onSignUp: (input: SignUpInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

const FARMER_AUTH_COPY = {
  bn: {
    brand: 'অঙ্কুর • কৃষক',
    badge: 'কৃষক অ্যাকাউন্ট',
    loginTab: 'লগ ইন',
    signupTab: 'নতুন অ্যাকাউন্ট',
    loginTitle: 'কৃষক পোর্টালে লগ ইন করুন',
    signupTitle: 'নতুন কৃষক অ্যাকাউন্ট খুলুন',
    loginSub: 'আপনার ফসল, অর্ডার ও পেমেন্ট দেখতে ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।',
    signupSub: 'সরাসরি দোকানে ফসল বিক্রি করতে আপনার নাম, ইমেইল ও পাসওয়ার্ড দিন।',
    voiceLoginPrompt: 'আপনার ইমেইল এবং পাসওয়ার্ড লিখে লগ ইন বোতামে চাপ দিন।',
    voiceSignupPrompt: 'আপনার নাম, ইমেইল এবং পাসওয়ার্ড লিখে নতুন কৃষক অ্যাকাউন্ট খুলুন।',
    locationDetecting: 'অবস্থান শনাক্ত হচ্ছে...',
    locationTracking: 'লাইভ লোকেশন চালু',
    nameLabel: 'আপনার নাম',
    namePlaceholder: 'যেমন: রহিম উদ্দিন',
    phoneLabel: 'মোবাইল নম্বর (ঐচ্ছিক)',
    phonePlaceholder: '017XXXXXXXX',
    emailLabel: 'ইমেইল ঠিকানা',
    emailPlaceholder: 'farmer@example.com',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'কমপক্ষে ৬ অক্ষর',
    confirmLabel: 'পাসওয়ার্ড নিশ্চিত করুন',
    confirmPlaceholder: 'আবার পাসওয়ার্ড দিন',
    loginBtn: 'লগ ইন করুন',
    signupBtn: 'কৃষক অ্যাকাউন্ট তৈরি করুন',
    switchToSignup: 'অ্যাকাউন্ট নেই? নতুন অ্যাকাউন্ট খুলুন',
    switchToLogin: 'আগে থেকেই অ্যাকাউন্ট আছে? লগ ইন করুন',
    configMissing:
      'Supabase কনফিগার করা হয়নি। EXPO_PUBLIC_SUPABASE_URL এবং EXPO_PUBLIC_SUPABASE_ANON_KEY সেট করুন।',
    errorName: 'অনুগ্রহ করে আপনার নাম লিখুন।',
    errorEmail: 'সঠিক ইমেইল ঠিকানা দিন।',
    errorPassword: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    errorMismatch: 'পাসওয়ার্ড দুটি মিলছে না।',
  },
  en: {
    brand: 'Ankur • Farmer',
    badge: 'Farmer Portal',
    loginTab: 'Log In',
    signupTab: 'Sign Up',
    loginTitle: 'Log in to Farmer Portal',
    signupTitle: 'Create your farmer account',
    loginSub: 'Sign in with your email and password to manage harvests, orders, and payouts.',
    signupSub: 'Register with your name, email, and password to sell produce directly to shops.',
    voiceLoginPrompt: 'Enter your email address and password, then tap Log In.',
    voiceSignupPrompt: 'Enter your name, email address, and password to create a farmer account.',
    locationDetecting: 'Detecting location...',
    locationTracking: 'Live GPS active',
    nameLabel: 'Full Name',
    namePlaceholder: 'e.g. Rahim Uddin',
    phoneLabel: 'Mobile Number (Optional)',
    phonePlaceholder: '017XXXXXXXX',
    emailLabel: 'Email Address',
    emailPlaceholder: 'farmer@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    confirmLabel: 'Confirm Password',
    confirmPlaceholder: 'Re-enter your password',
    loginBtn: 'Log In',
    signupBtn: 'Create Farmer Account',
    switchToSignup: "Don't have an account? Sign up",
    switchToLogin: 'Already have an account? Log in',
    configMissing:
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.',
    errorName: 'Please enter your full name.',
    errorEmail: 'Please enter a valid email address.',
    errorPassword: 'Password must be at least 6 characters.',
    errorMismatch: 'Passwords do not match.',
  },
} as const;

function FarmerPortraitIllustration() {
  return (
    <View style={styles.illustrationWrap}>
      <Svg width={96} height={96} viewBox="0 0 132 132">
        <Circle cx={66} cy={66} r={62} fill={COLORS.primarySoft} />
        <Path
          d="M24 88 C18 74, 24 58, 34 52 C32 68, 32 78, 24 88 Z"
          fill="#C5DBC0"
        />
        <Path
          d="M108 88 C114 74, 108 58, 98 52 C100 68, 100 78, 108 88 Z"
          fill="#C5DBC0"
        />
        <Path
          d="M32 108 C34 86, 48 78, 66 78 C84 78, 98 86, 100 108 Z"
          fill="#FFFFFF"
          stroke={COLORS.borderStrong}
          strokeWidth={2}
        />
        <Rect x={59} y={64} width={14} height={16} rx={6} fill="#D8A07A" />
        <Circle cx={66} cy={52} r={17} fill="#E0AB84" />
        <Path
          d="M52 54 C54 66, 78 66, 80 54 C76 62, 56 62, 52 54 Z"
          fill="#2D3A2B"
        />
        <Circle cx={60} cy={50} r={1.8} fill="#1A2B12" />
        <Circle cx={72} cy={50} r={1.8} fill="#1A2B12" />
        <Ellipse cx={66} cy={38} rx={28} ry={7} fill="#E7C26B" />
        <Path d="M46 37 C48 23, 84 23, 86 37 Z" fill="#D7AD52" />
        <Rect x={38} y={96} width={56} height={22} rx={4} fill="#D2A76A" />
        <Rect x={42} y={102} width={48} height={3} rx={1.5} fill="#B8894B" />
        <Circle cx={50} cy={95} r={7} fill="#D94A2B" />
        <Circle cx={61} cy={93} r={7.5} fill="#E25835" />
        <Circle cx={72} cy={94} r={7} fill="#D94A2B" />
        <Circle cx={82} cy={95} r={6.5} fill="#E25835" />
      </Svg>
    </View>
  );
}

export function VoiceRegistrationScreen({
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  onChangeLang,
  onSpeak,
  onSignIn,
  onSignUp,
  onClearFeedback,
}: VoiceRegistrationScreenProps) {
  const copy = FARMER_AUTH_COPY[lang];
  const location = useLiveLocation('farmer', lang);

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setLocalError(null);
    onClearFeedback();
  };

  const handleSubmit = async () => {
    setLocalError(null);
    onClearFeedback();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError(copy.errorEmail);
      return;
    }
    if (password.length < 6) {
      setLocalError(copy.errorPassword);
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setLocalError(copy.errorName);
        return;
      }
      if (password !== confirmPassword) {
        setLocalError(copy.errorMismatch);
        return;
      }

      const result = await onSignUp({
        email: trimmedEmail,
        password,
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        locationArea: location.areaLabel,
      });

      if (result.ok && result.needsEmailConfirmation) {
        setPassword('');
        setConfirmPassword('');
        setMode('login');
      }
      return;
    }

    await onSignIn({
      email: trimmedEmail,
      password,
    });
  };

  const displayError = localError ?? authError;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header */}
        <View style={styles.topRow}>
          <View style={styles.titleCol}>
            <Text style={styles.brandLabel}>{copy.brand}</Text>
          </View>

          <View style={styles.topActions}>
            <TouchableOpacity
              accessibilityLabel="Read instructions aloud"
              activeOpacity={0.8}
              style={styles.speakerBtn}
              onPress={() =>
                onSpeak(
                  mode === 'login' ? copy.voiceLoginPrompt : copy.voiceSignupPrompt
                )
              }
            >
              <Volume2 color={COLORS.primaryDark} size={18} strokeWidth={2.3} />
            </TouchableOpacity>
            <LanguageToggle lang={lang} onChangeLang={onChangeLang} />
          </View>
        </View>

        {/* Hero Row with Farmer Illustration */}
        <View style={styles.heroRow}>
          <FarmerPortraitIllustration />
          <View style={styles.heroTextCol}>
            <View style={styles.badge}>
              <Sprout color={COLORS.primaryDark} size={14} strokeWidth={2.3} />
              <Text style={styles.badgeText}>{copy.badge}</Text>
            </View>
            <Text style={styles.title}>
              {mode === 'login' ? copy.loginTitle : copy.signupTitle}
            </Text>
            <Text style={styles.subtitle}>
              {mode === 'login' ? copy.loginSub : copy.signupSub}
            </Text>
          </View>
        </View>

        {/* Live Auto-Detected Location Pill */}
        <View style={styles.locationPill}>
          <View style={[styles.liveDot, location.isTracking && styles.liveDotActive]} />
          <MapPin color={COLORS.primaryDark} size={15} strokeWidth={2.3} />
          <Text style={styles.locationText} numberOfLines={1}>
            {location.isDetecting
              ? copy.locationDetecting
              : `${location.areaLabel} • ${copy.locationTracking}`}
          </Text>
        </View>

        {/* Mode Switcher */}
        <View style={styles.modeBar}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.modePill, mode === 'login' && styles.modePillActive]}
            onPress={() => switchMode('login')}
          >
            <Text
              style={[styles.modeText, mode === 'login' && styles.modeTextActive]}
            >
              {copy.loginTab}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.modePill, mode === 'signup' && styles.modePillActive]}
            onPress={() => switchMode('signup')}
          >
            <Text
              style={[styles.modeText, mode === 'signup' && styles.modeTextActive]}
            >
              {copy.signupTab}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Supabase config warning */}
        {!isConfigured ? (
          <View style={styles.errorBanner}>
            <AlertCircle color={COLORS.danger} size={18} strokeWidth={2.2} />
            <Text style={styles.errorBannerText}>{copy.configMissing}</Text>
          </View>
        ) : null}

        {/* Email verification notice */}
        {authNotice ? (
          <View style={styles.noticeBanner}>
            <CheckCircle2 color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
            <Text style={styles.noticeBannerText}>{authNotice}</Text>
          </View>
        ) : null}

        {/* Auth Form Card */}
        <View style={styles.formCard}>
          {mode === 'signup' ? (
            <>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{copy.nameLabel}</Text>
                <View style={styles.inputRow}>
                  <User color={COLORS.textMuted} size={18} strokeWidth={2} />
                  <TextInput
                    style={styles.input}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder={copy.namePlaceholder}
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="words"
                    editable={!submitting}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{copy.phoneLabel}</Text>
                <View style={styles.inputRow}>
                  <Phone color={COLORS.textMuted} size={18} strokeWidth={2} />
                  <TextInput
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder={copy.phonePlaceholder}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="phone-pad"
                    editable={!submitting}
                  />
                </View>
              </View>
            </>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{copy.emailLabel}</Text>
            <View style={styles.inputRow}>
              <Mail color={COLORS.textMuted} size={18} strokeWidth={2} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder={copy.emailPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!submitting}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{copy.passwordLabel}</Text>
            <View style={styles.inputRow}>
              <Lock color={COLORS.textMuted} size={18} strokeWidth={2} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder={copy.passwordPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
              />
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff color={COLORS.textMuted} size={18} strokeWidth={2} />
                ) : (
                  <Eye color={COLORS.textMuted} size={18} strokeWidth={2} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {mode === 'signup' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{copy.confirmLabel}</Text>
              <View style={styles.inputRow}>
                <Lock color={COLORS.textMuted} size={18} strokeWidth={2} />
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder={copy.confirmPlaceholder}
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!submitting}
                />
              </View>
            </View>
          ) : null}

          {displayError ? (
            <View style={styles.inlineError}>
              <AlertCircle color={COLORS.danger} size={16} strokeWidth={2.2} />
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.86}
            style={[
              styles.primaryBtn,
              (submitting || !isConfigured) && styles.primaryBtnDisabled,
            ]}
            disabled={submitting || !isConfigured}
            onPress={() => void handleSubmit()}
          >
            {submitting ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>
                  {mode === 'login' ? copy.loginBtn : copy.signupBtn}
                </Text>
                <ArrowRight color={COLORS.white} size={18} strokeWidth={2.4} />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Bottom Mode Switch Link */}
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.switchLinkWrap}
          onPress={() => switchMode(mode === 'login' ? 'signup' : 'login')}
        >
          <Text style={styles.switchLinkText}>
            {mode === 'login' ? copy.switchToSignup : copy.switchToLogin}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 14,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  brandLabel: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primaryDark,
    letterSpacing: -0.3,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speakerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 2,
  },
  illustrationWrap: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextCol: {
    flex: 1,
    gap: 4,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    lineHeight: 19,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.amber,
  },
  liveDotActive: {
    backgroundColor: COLORS.primaryBright,
  },
  locationText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: COLORS.surface,
    ...cardShadow,
  },
  modeText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 14,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.danger,
    lineHeight: 18,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    padding: 12,
  },
  noticeBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
    lineHeight: 19,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 13,
    ...cardShadow,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.danger,
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 16,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  switchLinkWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
    textDecorationLine: 'underline',
  },
});
