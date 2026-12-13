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
  Truck,
  User,
} from 'lucide-react-native';
import {
  AuthActionResult,
  AuthMode,
  buyerCardShadow,
  Language,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  SignInInput,
  SignUpInput,
  useLiveLocation,
} from '@krishi/shared';

type RiderAuthScreenProps = {
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  onChangeLang: (lang: Language) => void;
  onSignIn: (input: SignInInput) => Promise<AuthActionResult>;
  onSignUp: (input: SignUpInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

const RIDER_AUTH_COPY = {
  bn: {
    badge: 'চালক সাইন-ইন ও নিবন্ধন',
    loginTab: 'লগ ইন',
    signupTab: 'নতুন অ্যাকাউন্ট',
    loginTitle: 'ডেলিভারি অ্যাকাউন্টে লগ ইন করুন',
    signupTitle: 'নতুন চালক অ্যাকাউন্ট খুলুন',
    loginSubtitle: 'আপনার নির্ধারিত ট্রিপ ও আয় দেখতে ইমেইল ও পাসওয়ার্ড দিন।',
    signupSubtitle: 'আপনার নাম, গাড়ির তথ্য ও ইমেইল দিয়ে ডেলিভারি চালক হিসেবে নিবন্ধন করুন।',
    locationDetecting: 'চালকের অবস্থান শনাক্ত হচ্ছে...',
    locationTracking: 'লাইভ রুট ট্র্যাকিং চালু',
    nameLabel: 'চালকের নাম',
    namePlaceholder: 'যেমন: রাশেদ মিয়া',
    vehicleLabel: 'গাড়ি ও নম্বর প্লেট',
    vehiclePlaceholder: 'যেমন: পিকআপ ভ্যান • বগুড়া ট-১২৩৪',
    phoneLabel: 'মোবাইল নম্বর (ঐচ্ছিক)',
    phonePlaceholder: '018XXXXXXXX',
    emailLabel: 'ইমেইল ঠিকানা',
    emailPlaceholder: 'rider@example.com',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'কমপক্ষে ৬ অক্ষর',
    confirmLabel: 'পাসওয়ার্ড নিশ্চিত করুন',
    confirmPlaceholder: 'আবার পাসওয়ার্ড দিন',
    loginBtn: 'লগ ইন করুন',
    signupBtn: 'চালক অ্যাকাউন্ট তৈরি করুন',
    switchToSignup: 'অ্যাকাউন্ট নেই? নতুন চালক নিবন্ধন করুন',
    switchToLogin: 'আগে থেকেই অ্যাকাউন্ট আছে? লগ ইন করুন',
    configMissing:
      'Supabase কনফিগার করা হয়নি। EXPO_PUBLIC_SUPABASE_URL এবং EXPO_PUBLIC_SUPABASE_ANON_KEY সেট করুন।',
    errorName: 'অনুগ্রহ করে চালকের নাম লিখুন।',
    errorVehicle: 'অনুগ্রহ করে গাড়ি ও নম্বর প্লেট লিখুন।',
    errorEmail: 'সঠিক ইমেইল ঠিকানা দিন।',
    errorPassword: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    errorMismatch: 'পাসওয়ার্ড দুটি মিলছে না।',
  },
  en: {
    badge: 'Rider Sign In & Registration',
    loginTab: 'Log In',
    signupTab: 'Sign Up',
    loginTitle: 'Log in to start deliveries',
    signupTitle: 'Create your rider account',
    loginSubtitle: 'Sign in with your email and password to view assigned trips and earnings.',
    signupSubtitle: 'Register your name, vehicle details, and email to deliver produce.',
    locationDetecting: 'Detecting rider location...',
    locationTracking: 'Live route tracking active',
    nameLabel: 'Rider Name',
    namePlaceholder: 'e.g. Rashed Mia',
    vehicleLabel: 'Vehicle & Plate No.',
    vehiclePlaceholder: 'e.g. Pickup Van • Bogura T-1234',
    phoneLabel: 'Mobile Number (Optional)',
    phonePlaceholder: '018XXXXXXXX',
    emailLabel: 'Email Address',
    emailPlaceholder: 'rider@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    confirmLabel: 'Confirm Password',
    confirmPlaceholder: 'Re-enter your password',
    loginBtn: 'Log In',
    signupBtn: 'Create Rider Account',
    switchToSignup: "Don't have an account? Sign up",
    switchToLogin: 'Already have an account? Log in',
    configMissing:
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.',
    errorName: 'Please enter the rider name.',
    errorVehicle: 'Please enter your vehicle and plate number.',
    errorEmail: 'Please enter a valid email address.',
    errorPassword: 'Password must be at least 6 characters.',
    errorMismatch: 'Passwords do not match.',
  },
} as const;

export function RiderAuthScreen({
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  onChangeLang,
  onSignIn,
  onSignUp,
  onClearFeedback,
}: RiderAuthScreenProps) {
  const t = RIDER_TRANSLATIONS[lang];
  const copy = RIDER_AUTH_COPY[lang];
  const location = useLiveLocation('rider', lang);

  const [mode, setMode] = useState<AuthMode>('login');
  const [riderName, setRiderName] = useState('');
  const [vehicle, setVehicle] = useState('');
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
      if (!riderName.trim()) {
        setLocalError(copy.errorName);
        return;
      }
      if (!vehicle.trim()) {
        setLocalError(copy.errorVehicle);
        return;
      }
      if (password !== confirmPassword) {
        setLocalError(copy.errorMismatch);
        return;
      }

      const result = await onSignUp({
        email: trimmedEmail,
        password,
        fullName: riderName.trim(),
        vehicleInfo: vehicle.trim(),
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
      <View style={styles.header}>
        <Text style={styles.brandTitle}>{t.brand}</Text>

        <View style={styles.langWrap}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.langBtn, lang === 'bn' && styles.langBtnActive]}
            onPress={() => onChangeLang('bn')}
          >
            <Text style={[styles.langText, lang === 'bn' && styles.langTextActive]}>
              বাংলা
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
            onPress={() => onChangeLang('en')}
          >
            <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>
              EN
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Truck color={RIDER_COLORS.teal} size={14} strokeWidth={2.2} />
            <Text style={styles.badgeText}>{copy.badge}</Text>
          </View>
          <Text style={styles.title}>
            {mode === 'login' ? copy.loginTitle : copy.signupTitle}
          </Text>
          <Text style={styles.subtitle}>
            {mode === 'login' ? copy.loginSubtitle : copy.signupSubtitle}
          </Text>
        </View>

        {/* Auto-detected & Live Tracked Location Banner */}
        <View style={styles.locationCard}>
          <View style={[styles.liveDot, location.isTracking && styles.liveDotActive]} />
          <MapPin color={RIDER_COLORS.teal} size={16} strokeWidth={2.3} />
          <View style={styles.locationMeta}>
            <Text style={styles.locationArea} numberOfLines={1}>
              {location.isDetecting ? copy.locationDetecting : location.areaLabel}
            </Text>
            <Text style={styles.locationTrack}>{copy.locationTracking}</Text>
          </View>
        </View>

        {/* Log In / Sign Up Mode Switcher */}
        <View style={styles.modeBar}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.modeBtn, mode === 'login' && styles.modeBtnActive]}
            onPress={() => switchMode('login')}
          >
            <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>
              {copy.loginTab}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.modeBtn, mode === 'signup' && styles.modeBtnActive]}
            onPress={() => switchMode('signup')}
          >
            <Text style={[styles.modeText, mode === 'signup' && styles.modeTextActive]}>
              {copy.signupTab}
            </Text>
          </TouchableOpacity>
        </View>

        {!isConfigured ? (
          <View style={styles.errorBanner}>
            <AlertCircle color="#B43C18" size={18} strokeWidth={2.2} />
            <Text style={styles.errorBannerText}>{copy.configMissing}</Text>
          </View>
        ) : null}

        {authNotice ? (
          <View style={styles.noticeBanner}>
            <CheckCircle2 color={RIDER_COLORS.teal} size={18} strokeWidth={2.2} />
            <Text style={styles.noticeBannerText}>{authNotice}</Text>
          </View>
        ) : null}

        <View style={styles.formCard}>
          {mode === 'signup' ? (
            <>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{copy.nameLabel}</Text>
                <View style={styles.inputRow}>
                  <User color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                  <TextInput
                    style={styles.input}
                    value={riderName}
                    onChangeText={setRiderName}
                    placeholder={copy.namePlaceholder}
                    placeholderTextColor={RIDER_COLORS.textMuted}
                    autoCapitalize="words"
                    editable={!submitting}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{copy.vehicleLabel}</Text>
                <View style={styles.inputRow}>
                  <Truck color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                  <TextInput
                    style={styles.input}
                    value={vehicle}
                    onChangeText={setVehicle}
                    placeholder={copy.vehiclePlaceholder}
                    placeholderTextColor={RIDER_COLORS.textMuted}
                    editable={!submitting}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{copy.phoneLabel}</Text>
                <View style={styles.inputRow}>
                  <Phone color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                  <TextInput
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    placeholder={copy.phonePlaceholder}
                    placeholderTextColor={RIDER_COLORS.textMuted}
                    editable={!submitting}
                  />
                </View>
              </View>
            </>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{copy.emailLabel}</Text>
            <View style={styles.inputRow}>
              <Mail color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder={copy.emailPlaceholder}
                placeholderTextColor={RIDER_COLORS.textMuted}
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
              <Lock color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder={copy.passwordPlaceholder}
                placeholderTextColor={RIDER_COLORS.textMuted}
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
                  <EyeOff color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                ) : (
                  <Eye color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {mode === 'signup' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{copy.confirmLabel}</Text>
              <View style={styles.inputRow}>
                <Lock color={RIDER_COLORS.textMuted} size={18} strokeWidth={2} />
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder={copy.confirmPlaceholder}
                  placeholderTextColor={RIDER_COLORS.textMuted}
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
              <AlertCircle color="#B43C18" size={16} strokeWidth={2.2} />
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
              <ActivityIndicator color={RIDER_COLORS.white} size="small" />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>
                  {mode === 'login' ? copy.loginBtn : copy.signupBtn}
                </Text>
                <ArrowRight color={RIDER_COLORS.white} size={18} strokeWidth={2.4} />
              </>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.switchWrap}
          onPress={() => switchMode(mode === 'login' ? 'signup' : 'login')}
        >
          <Text style={styles.switchText}>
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
    backgroundColor: RIDER_COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
  },
  brandTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    letterSpacing: -0.3,
  },
  langWrap: {
    flexDirection: 'row',
    backgroundColor: RIDER_COLORS.surfaceMuted,
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
  },
  langBtn: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: RIDER_COLORS.teal,
  },
  langText: {
    fontSize: 12,
    fontWeight: '800',
    color: RIDER_COLORS.textSecondary,
  },
  langTextActive: {
    color: RIDER_COLORS.white,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 32,
    gap: 14,
  },
  hero: {
    gap: 5,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RIDER_COLORS.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: RIDER_COLORS.teal,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: RIDER_COLORS.textMuted,
    lineHeight: 20,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: RIDER_COLORS.borderStrong,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D97706',
  },
  liveDotActive: {
    backgroundColor: '#16A34A',
  },
  locationMeta: {
    flex: 1,
    gap: 1,
  },
  locationArea: {
    fontSize: 13.5,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  locationTrack: {
    fontSize: 11.5,
    fontWeight: '600',
    color: RIDER_COLORS.textSecondary,
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: RIDER_COLORS.surfaceMuted,
    borderRadius: 16,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: RIDER_COLORS.teal,
  },
  modeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RIDER_COLORS.textSecondary,
  },
  modeTextActive: {
    color: RIDER_COLORS.white,
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FCECE5',
    borderWidth: 1,
    borderColor: '#F5CFC0',
    borderRadius: 14,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B43C18',
    lineHeight: 18,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: RIDER_COLORS.borderStrong,
    borderRadius: 14,
    padding: 12,
  },
  noticeBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: RIDER_COLORS.teal,
    lineHeight: 19,
  },
  formCard: {
    backgroundColor: RIDER_COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    gap: 13,
    ...buyerCardShadow,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RIDER_COLORS.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: RIDER_COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    paddingHorizontal: 12,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: RIDER_COLORS.text,
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FCECE5',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B43C18',
  },
  primaryBtn: {
    backgroundColor: RIDER_COLORS.teal,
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
    color: RIDER_COLORS.white,
  },
  switchWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RIDER_COLORS.teal,
    textDecorationLine: 'underline',
  },
});
