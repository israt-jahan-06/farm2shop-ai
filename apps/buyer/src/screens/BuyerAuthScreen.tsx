import React, { useState } from 'react';
import {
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
  ArrowRight,
  Check,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  Store,
  User,
} from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  Language,
  saveUserProfile,
  useLiveLocation,
} from '@krishi/shared';

type BuyerAuthScreenProps = {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onAuthenticated: (profile: {
    shopName: string;
    ownerName: string;
    phone: string;
  }) => void;
};

const SIM_DEFAULT = {
  number: '01712345678',
  displayBn: '+880 ১৭১২-৩৪৫৬৭৮',
  displayEn: '+880 1712-345678',
  carrierBn: 'সিম ১ • গ্রামীণফোন',
  carrierEn: 'SIM 1 • Grameenphone',
};

const AUTH_COPY = {
  bn: {
    badge: 'দোকান সাইন-ইন ও নিবন্ধন',
    title: 'আপনার দোকান চালু করুন',
    subtitle: 'সরাসরি কৃষকের কাছ থেকে পাইকারি দামে পণ্য কিনতে সাইন ইন করুন।',
    locationDetecting: 'দোকানের অবস্থান শনাক্ত হচ্ছে...',
    locationTracking: 'লাইভ জিপিএস ট্র্যাকিং চালু',
    shopLabel: 'দোকানের নাম',
    shopPlaceholder: 'যেমন: সবুজ বাজার স্টোর',
    ownerLabel: 'আপনার নাম',
    ownerPlaceholder: 'যেমন: আরিফ হোসেন',
    phoneLabel: 'মোবাইল নম্বর',
    simBadge: 'বর্তমান সিম (ডিফল্ট)',
    useOtherNumber: 'অন্য নম্বর ব্যবহার করুন',
    useCurrentSim: 'বর্তমান সিম ব্যবহার করুন',
    phonePlaceholder: '017XXXXXXXX',
    sendOtp: 'ভেরিফিকেশন কোড পাঠান',
    demoBypass: 'ডেমো দোকান দিয়ে দেখুন',
    otpTitle: 'মোবাইল যাচাই করুন',
    otpSub: (phone: string) => `${phone} নম্বরে পাঠানো ৪ সংখ্যার কোড দিন`,
    otpLabel: '৪ সংখ্যার ওটিপি কোড',
    otpHint: 'ডেমো কোড: ১২৩৪',
    fillDemo: 'ডেমো কোড দিন',
    verifyBtn: 'যাচাই করে প্রবেশ করুন',
    editBtn: 'নম্বর পরিবর্তন করুন',
    errorFields: 'দোকানের নাম ও আপনার নাম দিন',
    errorPhone: 'সঠিক মোবাইল নম্বর দিন (কমপক্ষে ১১ ডিজিট)',
    errorOtp: '৪ সংখ্যার কোড দিন',
  },
  en: {
    badge: 'Store Sign In & Onboarding',
    title: 'Set up your store',
    subtitle: 'Sign in to source fresh produce directly from farmers at wholesale rates.',
    locationDetecting: 'Detecting store location...',
    locationTracking: 'Live GPS tracking active',
    shopLabel: 'Shop Name',
    shopPlaceholder: 'e.g. Sabuj Bazar Store',
    ownerLabel: 'Owner Name',
    ownerPlaceholder: 'e.g. Arif Hossain',
    phoneLabel: 'Mobile Number',
    simBadge: 'Current SIM (Default)',
    useOtherNumber: 'Use another number',
    useCurrentSim: 'Use current SIM',
    phonePlaceholder: '017XXXXXXXX',
    sendOtp: 'Send Verification Code',
    demoBypass: 'Continue with demo store',
    otpTitle: 'Verify your number',
    otpSub: (phone: string) => `Enter the 4-digit code sent to ${phone}`,
    otpLabel: '4-digit OTP Code',
    otpHint: 'Demo code: 1234',
    fillDemo: 'Use demo code',
    verifyBtn: 'Verify & Enter Store',
    editBtn: 'Edit details',
    errorFields: 'Please enter your shop name and owner name',
    errorPhone: 'Please enter a valid 11-digit mobile number',
    errorOtp: 'Please enter a 4-digit code',
  },
} as const;

export function BuyerAuthScreen({
  lang,
  onChangeLang,
  onAuthenticated,
}: BuyerAuthScreenProps) {
  const b = BUYER_TRANSLATIONS[lang];
  const copy = AUTH_COPY[lang];
  const location = useLiveLocation('buyer', lang);

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [useSim, setUseSim] = useState(true);
  const [customPhone, setCustomPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);

  const activePhone = useSim ? SIM_DEFAULT.number : customPhone;

  const handleSendOtp = () => {
    if (!shopName.trim() || !ownerName.trim()) {
      setError(copy.errorFields);
      return;
    }
    const digits = activePhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(copy.errorPhone);
      return;
    }
    setError(null);
    setStep('otp');
  };

  const handleVerify = () => {
    const digits = otp.replace(/\D/g, '');
    if (digits.length < 4) {
      setError(copy.errorOtp);
      return;
    }
    setError(null);
    const cleanShop = shopName.trim();
    const cleanOwner = ownerName.trim();
    void saveUserProfile({
      id: `buyer-${activePhone}`,
      role: 'buyer',
      name: cleanOwner,
      shopName: cleanShop,
      phone: activePhone,
      location: location.areaLabel,
    });
    onAuthenticated({
      shopName: cleanShop,
      ownerName: cleanOwner,
      phone: activePhone,
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.brandTitle}>{b.brand}</Text>

        <View style={styles.langWrap}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.langBtn, lang === 'bn' && styles.langBtnActive]}
            onPress={() => onChangeLang('bn')}
          >
            <Text style={[styles.langText, lang === 'bn' && styles.langTextActive]}>
              বাং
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
            <Store color={BUYER_COLORS.navy} size={14} strokeWidth={2.2} />
            <Text style={styles.badgeText}>{copy.badge}</Text>
          </View>
          <Text style={styles.title}>
            {step === 'details' ? copy.title : copy.otpTitle}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'details' ? copy.subtitle : copy.otpSub(`+880 ${activePhone}`)}
          </Text>
        </View>

        {/* Auto-detected & Live Tracked Location Banner */}
        <View style={styles.locationCard}>
          <View style={[styles.liveDot, location.isTracking && styles.liveDotActive]} />
          <MapPin color={BUYER_COLORS.navy} size={16} strokeWidth={2.3} />
          <View style={styles.locationMeta}>
            <Text style={styles.locationArea} numberOfLines={1}>
              {location.isDetecting ? copy.locationDetecting : location.areaLabel}
            </Text>
            <Text style={styles.locationTrack}>{copy.locationTracking}</Text>
          </View>
        </View>

        {step === 'details' ? (
          <View style={styles.formCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{copy.shopLabel}</Text>
              <View style={styles.inputRow}>
                <Store color={BUYER_COLORS.textMuted} size={18} strokeWidth={2} />
                <TextInput
                  style={styles.input}
                  value={shopName}
                  onChangeText={setShopName}
                  placeholder={copy.shopPlaceholder}
                  placeholderTextColor={BUYER_COLORS.textMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{copy.ownerLabel}</Text>
              <View style={styles.inputRow}>
                <User color={BUYER_COLORS.textMuted} size={18} strokeWidth={2} />
                <TextInput
                  style={styles.input}
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder={copy.ownerPlaceholder}
                  placeholderTextColor={BUYER_COLORS.textMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>{copy.phoneLabel}</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    setError(null);
                    setUseSim((prev) => !prev);
                  }}
                >
                  <Text style={styles.switchNumText}>
                    {useSim ? copy.useOtherNumber : copy.useCurrentSim}
                  </Text>
                </TouchableOpacity>
              </View>

              {useSim ? (
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.simCard}
                  onPress={() => setUseSim(true)}
                >
                  <View style={styles.simIconWrap}>
                    <Smartphone color={BUYER_COLORS.navy} size={18} strokeWidth={2.2} />
                  </View>
                  <View style={styles.simInfo}>
                    <Text style={styles.simBadge}>{copy.simBadge}</Text>
                    <Text style={styles.simNumber}>
                      {lang === 'bn' ? SIM_DEFAULT.displayBn : SIM_DEFAULT.displayEn}
                    </Text>
                    <Text style={styles.simCarrier}>
                      {lang === 'bn' ? SIM_DEFAULT.carrierBn : SIM_DEFAULT.carrierEn}
                    </Text>
                  </View>
                  <View style={styles.simCheck}>
                    <Check color={BUYER_COLORS.white} size={14} strokeWidth={2.8} />
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={styles.inputRow}>
                  <Phone color={BUYER_COLORS.textMuted} size={18} strokeWidth={2} />
                  <Text style={styles.prefix}>+880</Text>
                  <TextInput
                    style={styles.input}
                    value={customPhone}
                    onChangeText={setCustomPhone}
                    keyboardType="phone-pad"
                    placeholder={copy.phonePlaceholder}
                    placeholderTextColor={BUYER_COLORS.textMuted}
                    maxLength={14}
                    autoFocus
                  />
                </View>
              )}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.primaryBtn}
              onPress={handleSendOtp}
            >
              <Text style={styles.primaryBtnText}>{copy.sendOtp}</Text>
              <ArrowRight color={BUYER_COLORS.white} size={18} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.formCard}>
            <View style={styles.otpInfoBanner}>
              <ShieldCheck color={BUYER_COLORS.navy} size={20} strokeWidth={2.2} />
              <Text style={styles.otpInfoText}>{copy.otpLabel}</Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{copy.otpLabel}</Text>
              <TextInput
                style={styles.otpInput}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="••••"
                placeholderTextColor={BUYER_COLORS.textMuted}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.primaryBtn}
              onPress={handleVerify}
            >
              <CheckCircle2 color={BUYER_COLORS.white} size={18} strokeWidth={2.4} />
              <Text style={styles.primaryBtnText}>{copy.verifyBtn}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.secondaryBtn}
              onPress={() => {
                setError(null);
                setStep('details');
              }}
            >
              <Text style={styles.secondaryBtnText}>{copy.editBtn}</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BUYER_COLORS.bg,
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
    fontSize: 22,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    letterSpacing: -0.3,
  },
  langWrap: {
    flexDirection: 'row',
    backgroundColor: BUYER_COLORS.surfaceMuted,
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  langBtn: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  langText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.textSecondary,
  },
  langTextActive: {
    color: BUYER_COLORS.white,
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
    backgroundColor: BUYER_COLORS.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: BUYER_COLORS.textMuted,
    lineHeight: 20,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: BUYER_COLORS.borderStrong,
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
    color: BUYER_COLORS.navy,
  },
  locationTrack: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
  },
  formCard: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    gap: 14,
    ...buyerCardShadow,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  switchNumText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
    textDecorationLine: 'underline',
  },
  simCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderWidth: 1.5,
    borderColor: BUYER_COLORS.navy,
    borderRadius: 16,
    padding: 12,
  },
  simIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simInfo: {
    flex: 1,
    gap: 1,
  },
  simBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: BUYER_COLORS.navyMid,
  },
  simNumber: {
    fontSize: 15.5,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  simCarrier: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
  },
  simCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: BUYER_COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    paddingHorizontal: 12,
    height: 48,
  },
  prefix: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
    paddingRight: 4,
    borderRightWidth: 1,
    borderRightColor: BUYER_COLORS.borderStrong,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: BUYER_COLORS.text,
  },
  otpInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
  },
  otpInfoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  fillDemoBtn: {
    backgroundColor: BUYER_COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  fillDemoText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  otpInput: {
    backgroundColor: BUYER_COLORS.bg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BUYER_COLORS.borderStrong,
    height: 58,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 12,
    color: BUYER_COLORS.navy,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_COLORS.danger,
  },
  primaryBtn: {
    backgroundColor: BUYER_COLORS.navy,
    borderRadius: 16,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.white,
  },
  secondaryBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: BUYER_COLORS.surfaceMuted,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  skipWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
});
