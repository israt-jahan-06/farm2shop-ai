import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  MapPin,
  Phone,
  Smartphone,
  Store,
  Truck,
  User,
} from 'lucide-react-native';
import { AuthActionResult, PhoneOtpAuthInput } from '../auth/useRoleAuth';
import { rememberDevicePhone, useDetectedPhone } from '../hooks/useDetectedPhone';
import { useLiveLocation } from '../hooks/useLiveLocation';
import {
  formatLocalBdPhone,
  normalizeBdMsisdnClient,
  requestApplinkOtp,
  verifyApplinkOtp,
} from '../services/applinkAuthService';
import { COLORS, cardShadow } from '../theme';
import { Language, UserRole } from '../types';
import { AnimatedPressableScale, AnimatedScreenTransition } from './AnimatedPrimitives';

type AuthStep = 'phone' | 'otp' | 'location' | 'profile';

type VerifiedOtpState = {
  authEmail: string;
  authPassword: string;
  localPhone: string;
};

export type PhoneOtpAuthCardProps = {
  role: UserRole;
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  accentColor: string;
  accentSoftColor: string;
  onCompletePhoneAuth: (input: PhoneOtpAuthInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

const STEP_LABELS = {
  bn: ['ফোন', 'ওটিপি', 'অবস্থান', 'নাম'],
  en: ['Phone', 'OTP', 'Location', 'Name'],
};

export function PhoneOtpAuthCard({
  role,
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  accentColor,
  accentSoftColor,
  onCompletePhoneAuth,
  onClearFeedback,
}: PhoneOtpAuthCardProps) {
  const { isPhoneDevice, detectedPhone, detecting } = useDetectedPhone();
  const liveLocation = useLiveLocation(role, lang);

  const [step, setStep] = useState<AuthStep>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [editingDetectedPhone, setEditingDetectedPhone] = useState(false);
  const [otpSessionToken, setOtpSessionToken] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [verifiedOtp, setVerifiedOtp] = useState<VerifiedOtpState | null>(null);

  const [locationInput, setLocationInput] = useState('');
  const [locationEdited, setLocationEdited] = useState(false);

  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localInfo, setLocalInfo] = useState<string | null>(null);

  const effectiveLocation = locationEdited
    ? locationInput
    : liveLocation.areaLabel || locationInput;

  const effectivePhone =
    !editingDetectedPhone && isPhoneDevice && detectedPhone
      ? detectedPhone
      : phoneInput;

  const displayError = localError ?? authError;
  const displayNotice = localInfo ?? authNotice;
  const stepIndex =
    step === 'phone' ? 0 : step === 'otp' ? 1 : step === 'location' ? 2 : 3;

  const handleSendOtp = async (overridePhone?: string) => {
    onClearFeedback();
    setLocalError(null);
    setLocalInfo(null);

    const targetPhone = (overridePhone ?? effectivePhone).trim();
    if (!normalizeBdMsisdnClient(targetPhone)) {
      setLocalError(
        lang === 'bn'
          ? 'সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await requestApplinkOtp(targetPhone, lang);
      if (!res.ok || !res.otpSessionToken) {
        setLocalError(res.error || 'OTP request failed');
        return;
      }

      const formatted = res.localPhone || formatLocalBdPhone(targetPhone);
      setPhoneInput(formatted);
      setOtpSessionToken(res.otpSessionToken);
      setOtpInput('');
      setLocalInfo(
        lang === 'bn'
          ? `${formatted} নম্বরে Applink SMS OTP পাঠানো হয়েছে।`
          : `Applink SMS OTP sent to ${formatted}.`
      );
      setStep('otp');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    onClearFeedback();
    setLocalError(null);
    setLocalInfo(null);

    setBusy(true);
    try {
      const res = await verifyApplinkOtp({
        otpSessionToken,
        otp: otpInput,
        role,
        lang,
      });

      if (!res.ok || !res.authEmail || !res.authPassword) {
        setLocalError(res.error || 'OTP verification failed');
        return;
      }

      const verifiedPhone = res.localPhone || formatLocalBdPhone(phoneInput);
      await rememberDevicePhone(verifiedPhone);

      setVerifiedOtp({
        authEmail: res.authEmail,
        authPassword: res.authPassword,
        localPhone: verifiedPhone,
      });
      setLocalInfo(null);
      setStep('location');
    } finally {
      setBusy(false);
    }
  };

  const handleLocationContinue = () => {
    onClearFeedback();
    setLocalError(null);
    const cleaned = effectiveLocation.trim();
    if (!cleaned) {
      setLocalError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার এলাকার নাম লিখুন বা GPS লোকেশন শনাক্ত হওয়া পর্যন্ত অপেক্ষা করুন।'
          : 'Please enter your area or wait for GPS location detection.'
      );
      return;
    }
    setLocationInput(cleaned);
    setLocationEdited(true);
    setStep('profile');
  };

  const handleCompleteProfile = async () => {
    onClearFeedback();
    setLocalError(null);

    if (!verifiedOtp) {
      setStep('phone');
      return;
    }
    if (!fullName.trim()) {
      setLocalError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।'
          : 'Please enter your full name.'
      );
      return;
    }
    if (role === 'buyer' && !shopName.trim()) {
      setLocalError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার দোকানের নাম লিখুন।'
          : 'Please enter your shop name.'
      );
      return;
    }
    if (role === 'rider' && !vehicleInfo.trim()) {
      setLocalError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার গাড়ি ও নম্বর প্লেট লিখুন।'
          : 'Please enter your vehicle and plate number.'
      );
      return;
    }

    await onCompletePhoneAuth({
      authEmail: verifiedOtp.authEmail,
      authPassword: verifiedOtp.authPassword,
      phone: verifiedOtp.localPhone,
      fullName: fullName.trim(),
      locationArea: locationInput.trim(),
      shopName: role === 'buyer' ? shopName.trim() : undefined,
      vehicleInfo: role === 'rider' ? vehicleInfo.trim() : undefined,
    });
  };

  const isLoading = busy || submitting;

  return (
    <View style={styles.card}>
      {/* Step Progress Indicator */}
      <View style={styles.stepperRow}>
        {STEP_LABELS[lang].map((label, idx) => {
          const active = idx === stepIndex;
          const done = idx < stepIndex;
          return (
            <View key={label} style={styles.stepItem}>
              <View
                style={[
                  styles.stepDot,
                  done && { backgroundColor: accentColor, borderColor: accentColor },
                  active && {
                    backgroundColor: accentSoftColor,
                    borderColor: accentColor,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stepNum,
                    done && { color: COLORS.white },
                    active && { color: accentColor },
                  ]}
                >
                  {idx + 1}
                </Text>
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  (active || done) && { color: COLORS.text, fontWeight: '800' },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      {!isConfigured ? (
        <View style={styles.errorBanner}>
          <AlertCircle color="#B91C1C" size={16} strokeWidth={2.2} />
          <Text style={styles.errorBannerText}>
            {lang === 'bn'
              ? 'Supabase কনফিগার করা হয়নি। EXPO_PUBLIC_SUPABASE_URL এবং EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY সেট করুন।'
              : 'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'}
          </Text>
        </View>
      ) : null}

      {displayError ? (
        <View style={styles.errorBanner}>
          <AlertCircle color="#B91C1C" size={16} strokeWidth={2.2} />
          <Text style={styles.errorBannerText}>{displayError}</Text>
        </View>
      ) : null}

      {displayNotice ? (
        <View style={styles.noticeBanner}>
          <CheckCircle2 color="#166534" size={16} strokeWidth={2.2} />
          <Text style={styles.noticeBannerText}>{displayNotice}</Text>
        </View>
      ) : null}

      <AnimatedScreenTransition transitionKey={step} style={styles.stepBody}>
        {step === 'phone' && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>
              {lang === 'bn'
                ? 'মোবাইল নম্বর দিয়ে শুরু করুন'
                : 'Sign in with your mobile number'}
            </Text>
            <Text style={styles.stepSub}>
              {lang === 'bn'
                ? 'Applink SMS OTP দিয়ে আপনার নম্বর যাচাই করা হবে।'
                : 'We will verify your number with an Applink SMS OTP.'}
            </Text>

            {detecting ? (
              <View style={[styles.detectBox, { backgroundColor: accentSoftColor }]}>
                <ActivityIndicator size="small" color={accentColor} />
                <Text style={[styles.detectText, { color: accentColor }]}>
                  {lang === 'bn'
                    ? 'ফোনের সিম নম্বর শনাক্ত করা হচ্ছে...'
                    : 'Detecting your phone number...'}
                </Text>
              </View>
            ) : isPhoneDevice && detectedPhone && !editingDetectedPhone ? (
              <View style={[styles.detectedConfirmCard, { borderColor: accentColor }]}>
                <View style={styles.detectedHeader}>
                  <Smartphone color={accentColor} size={20} strokeWidth={2.2} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detectedLabel}>
                      {lang === 'bn'
                        ? 'শনাক্তকৃত মোবাইল নম্বর'
                        : 'Detected Phone Number'}
                    </Text>
                    <Text style={styles.detectedNumber}>{detectedPhone}</Text>
                  </View>
                </View>
                <Text style={styles.detectedConfirmPrompt}>
                  {lang === 'bn'
                    ? 'এটি কি আপনার বর্তমান মোবাইল নম্বর?'
                    : 'Is this your phone number?'}
                </Text>
                <View style={styles.detectedActions}>
                  <AnimatedPressableScale
                    style={[styles.primaryBtn, { backgroundColor: accentColor, flex: 1 }]}
                    disabled={isLoading || !isConfigured}
                    onPress={() => void handleSendOtp(detectedPhone)}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>
                          {lang === 'bn' ? 'হ্যাঁ, OTP পাঠান' : 'Yes, Send OTP'}
                        </Text>
                        <ArrowRight color={COLORS.white} size={17} strokeWidth={2.3} />
                      </>
                    )}
                  </AnimatedPressableScale>
                </View>
                <TouchableOpacity
                  style={styles.secondaryLink}
                  onPress={() => {
                    setEditingDetectedPhone(true);
                    setPhoneInput(detectedPhone);
                  }}
                >
                  <Text style={[styles.secondaryLinkText, { color: accentColor }]}>
                    {lang === 'bn'
                      ? 'অন্য নম্বর ব্যবহার করুন'
                      : 'Use a different number'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                  </Text>
                  <View style={styles.inputWrap}>
                    <Phone color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                    <TextInput
                      value={phoneInput}
                      onChangeText={setPhoneInput}
                      placeholder="017XXXXXXXX"
                      placeholderTextColor={COLORS.textMuted}
                      keyboardType="phone-pad"
                      style={styles.input}
                      editable={!isLoading}
                    />
                  </View>
                </View>

                <AnimatedPressableScale
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: accentColor },
                    (isLoading || !isConfigured) && styles.disabledBtn,
                  ]}
                  disabled={isLoading || !isConfigured}
                  onPress={() => void handleSendOtp()}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>
                        {lang === 'bn' ? 'SMS OTP পাঠান' : 'Send SMS OTP'}
                      </Text>
                      <ArrowRight color={COLORS.white} size={18} strokeWidth={2.3} />
                    </>
                  )}
                </AnimatedPressableScale>
              </>
            )}
          </View>
        )}

        {step === 'otp' && (
          <View style={styles.stepContent}>
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => {
                setLocalError(null);
                setLocalInfo(null);
                setStep('phone');
              }}
            >
              <ArrowLeft color={accentColor} size={16} strokeWidth={2.3} />
              <Text style={[styles.backText, { color: accentColor }]}>
                {lang === 'bn' ? 'নম্বর পরিবর্তন করুন' : 'Change number'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.stepTitle}>
              {lang === 'bn' ? 'OTP কোড যাচাই করুন' : 'Verify SMS OTP'}
            </Text>
            <Text style={styles.stepSub}>
              {lang === 'bn'
                ? `${phoneInput} নম্বরে পাঠানো OTP কোডটি লিখুন।`
                : `Enter the OTP code sent to ${phoneInput}.`}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                {lang === 'bn' ? 'OTP কোড' : 'OTP Code'}
              </Text>
              <View style={styles.inputWrap}>
                <KeyRound color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                <TextInput
                  value={otpInput}
                  onChangeText={setOtpInput}
                  placeholder="123456"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  maxLength={8}
                  style={styles.input}
                  editable={!isLoading}
                />
              </View>
            </View>

            <AnimatedPressableScale
              style={[
                styles.primaryBtn,
                { backgroundColor: accentColor },
                isLoading && styles.disabledBtn,
              ]}
              disabled={isLoading}
              onPress={() => void handleVerifyOtp()}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>
                    {lang === 'bn' ? 'OTP যাচাই করুন' : 'Verify OTP'}
                  </Text>
                  <ArrowRight color={COLORS.white} size={18} strokeWidth={2.3} />
                </>
              )}
            </AnimatedPressableScale>

            <TouchableOpacity
              style={styles.secondaryLink}
              disabled={isLoading}
              onPress={() => void handleSendOtp(phoneInput)}
            >
              <Text style={[styles.secondaryLinkText, { color: accentColor }]}>
                {lang === 'bn' ? 'পুনরায় OTP পাঠান' : 'Resend OTP'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 'location' && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>
              {lang === 'bn' ? 'আপনার অবস্থান জানান' : 'Confirm your location'}
            </Text>
            <Text style={styles.stepSub}>
              {lang === 'bn'
                ? 'সঠিক ডেলিভারি ও কাছাকাছি ম্যাচের জন্য আপনার এলাকার নাম নিশ্চিত করুন।'
                : 'Confirm your area for accurate matching and local delivery.'}
            </Text>

            <View style={[styles.locationBadge, { backgroundColor: accentSoftColor }]}>
              <MapPin color={accentColor} size={16} strokeWidth={2.2} />
              <Text style={[styles.locationBadgeText, { color: accentColor }]}>
                {liveLocation.isDetecting
                  ? lang === 'bn'
                    ? 'জিপিএস অবস্থান শনাক্ত হচ্ছে...'
                    : 'Detecting GPS location...'
                  : liveLocation.areaLabel
                  ? lang === 'bn'
                    ? `শনাক্ত হয়েছে: ${liveLocation.areaLabel}`
                    : `Detected: ${liveLocation.areaLabel}`
                  : lang === 'bn'
                  ? 'নিচে আপনার এলাকার নাম লিখুন'
                  : 'Enter your area below'}
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                {lang === 'bn' ? 'গ্রাম / বাজার / এলাকা' : 'Area / Market / Village'}
              </Text>
              <View style={styles.inputWrap}>
                <MapPin color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                <TextInput
                  value={effectiveLocation}
                  onChangeText={(text) => {
                    setLocationEdited(true);
                    setLocationInput(text);
                  }}
                  placeholder={
                    lang === 'bn' ? 'যেমন: বগুড়া সদর' : 'e.g. Bogura Sadar'
                  }
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <AnimatedPressableScale
              style={[styles.primaryBtn, { backgroundColor: accentColor }]}
              onPress={handleLocationContinue}
            >
              <Text style={styles.primaryBtnText}>
                {lang === 'bn' ? 'পরবর্তী ধাপ' : 'Continue'}
              </Text>
              <ArrowRight color={COLORS.white} size={18} strokeWidth={2.3} />
            </AnimatedPressableScale>
          </View>
        )}

        {step === 'profile' && (
          <View style={styles.stepContent}>
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => {
                setLocalError(null);
                setStep('location');
              }}
            >
              <ArrowLeft color={accentColor} size={16} strokeWidth={2.3} />
              <Text style={[styles.backText, { color: accentColor }]}>
                {lang === 'bn' ? 'অবস্থান পরিবর্তন করুন' : 'Edit location'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.stepTitle}>
              {lang === 'bn' ? 'আপনার নাম ও পরিচয়' : 'Your name & details'}
            </Text>
            <Text style={styles.stepSub}>
              {lang === 'bn'
                ? 'অ্যাকাউন্ট সম্পন্ন করতে আপনার নাম লিখুন।'
                : 'Enter your name to complete setup.'}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
              </Text>
              <View style={styles.inputWrap}>
                <User color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder={
                    role === 'farmer'
                      ? lang === 'bn'
                        ? 'যেমন: রহিম উদ্দিন'
                        : 'e.g. Rahim Uddin'
                      : role === 'buyer'
                      ? lang === 'bn'
                        ? 'যেমন: আরিফ হোসেন'
                        : 'e.g. Arif Hossain'
                      : lang === 'bn'
                      ? 'যেমন: রাশেদ মিয়া'
                      : 'e.g. Rashed Mia'
                  }
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                  editable={!isLoading}
                />
              </View>
            </View>

            {role === 'buyer' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {lang === 'bn' ? 'দোকানের নাম' : 'Shop Name'}
                </Text>
                <View style={styles.inputWrap}>
                  <Store color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                  <TextInput
                    value={shopName}
                    onChangeText={setShopName}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: সবুজ বাজার স্টোর'
                        : 'e.g. Sabuj Bazar Store'
                    }
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                    editable={!isLoading}
                  />
                </View>
              </View>
            ) : null}

            {role === 'rider' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {lang === 'bn' ? 'গাড়ি ও নম্বর প্লেট' : 'Vehicle & Plate No.'}
                </Text>
                <View style={styles.inputWrap}>
                  <Truck color={COLORS.textMuted} size={17} strokeWidth={2.1} />
                  <TextInput
                    value={vehicleInfo}
                    onChangeText={setVehicleInfo}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: পিকআপ ভ্যান • বগুড়া ট-১২৩৪'
                        : 'e.g. Pickup Van • Bogura T-1234'
                    }
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                    editable={!isLoading}
                  />
                </View>
              </View>
            ) : null}

            <AnimatedPressableScale
              style={[
                styles.primaryBtn,
                { backgroundColor: accentColor },
                isLoading && styles.disabledBtn,
              ]}
              disabled={isLoading}
              onPress={() => void handleCompleteProfile()}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>
                    {lang === 'bn' ? 'সম্পন্ন করুন ও প্রবেশ করুন' : 'Complete & Enter App'}
                  </Text>
                  <ArrowRight color={COLORS.white} size={18} strokeWidth={2.3} />
                </>
              )}
            </AnimatedPressableScale>
          </View>
        )}
      </AnimatedScreenTransition>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    ...cardShadow,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  stepItem: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  stepBody: {
    flex: 0,
  },
  stepContent: {
    gap: 12,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  stepSub: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
  },
  detectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
  },
  detectText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  detectedConfirmCard: {
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    backgroundColor: COLORS.bg,
  },
  detectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detectedLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  detectedNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  detectedConfirmPrompt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  detectedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  primaryBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  secondaryLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  secondaryLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 13,
    fontWeight: '700',
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  locationBadgeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 11,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#991B1B',
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    padding: 11,
  },
  noticeBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
  },
});
