import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Sprout, Volume2 } from 'lucide-react-native';
import {
  AuthActionResult,
  COLORS,
  Language,
  LanguageToggle,
  PhoneOtpAuthCard,
  PhoneOtpAuthInput,
} from '@krishi/shared';

type VoiceRegistrationScreenProps = {
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  onChangeLang: (lang: Language) => void;
  onSpeak: (text: string) => void;
  onCompletePhoneAuth: (input: PhoneOtpAuthInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

export function VoiceRegistrationScreen({
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  onChangeLang,
  onSpeak,
  onCompletePhoneAuth,
  onClearFeedback,
}: VoiceRegistrationScreenProps) {
  const voicePrompt =
    lang === 'bn'
      ? 'আপনার মোবাইল নম্বর দিন, Applink SMS কোড যাচাই করুন এবং আপনার এলাকা ও নাম দিয়ে প্রবেশ করুন।'
      : 'Enter your mobile number, verify the Applink SMS OTP, and confirm your location and name.';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <Sprout color={COLORS.white} size={20} strokeWidth={2.2} />
            </View>
            <View>
              <Text style={styles.brandText}>
                {lang === 'bn' ? 'অঙ্কুর • কৃষক' : 'Ankur • Farmer'}
              </Text>
              <Text style={styles.badgeText}>
                {lang === 'bn' ? 'কৃষক অ্যাকাউন্ট' : 'Farmer Portal'}
              </Text>
            </View>
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity
              style={styles.speakBtn}
              onPress={() => onSpeak(voicePrompt)}
              accessibilityLabel={lang === 'bn' ? 'শুনুন' : 'Listen'}
            >
              <Volume2 color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
            </TouchableOpacity>
            <LanguageToggle lang={lang} onChangeLang={onChangeLang} />
          </View>
        </View>

        <PhoneOtpAuthCard
          role="farmer"
          lang={lang}
          isConfigured={isConfigured}
          submitting={submitting}
          authError={authError}
          authNotice={authNotice}
          accentColor={COLORS.primaryDark}
          accentSoftColor={COLORS.primarySoft}
          onCompletePhoneAuth={onCompletePhoneAuth}
          onClearFeedback={onClearFeedback}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speakBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
