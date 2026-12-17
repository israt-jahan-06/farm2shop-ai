import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Truck } from 'lucide-react-native';
import {
  AuthActionResult,
  Language,
  LanguageToggle,
  PhoneOtpAuthCard,
  PhoneOtpAuthInput,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
} from '@krishi/shared';

type RiderAuthScreenProps = {
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  onChangeLang: (lang: Language) => void;
  onCompletePhoneAuth: (input: PhoneOtpAuthInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

export function RiderAuthScreen({
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  onChangeLang,
  onCompletePhoneAuth,
  onClearFeedback,
}: RiderAuthScreenProps) {
  const r = RIDER_TRANSLATIONS[lang];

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
              <Truck color="#FFFFFF" size={20} strokeWidth={2.2} />
            </View>
            <View>
              <Text style={styles.brandText}>{r.brand}</Text>
              <Text style={styles.badgeText}>
                {lang === 'bn' ? 'চালক সাইন-ইন ও নিবন্ধন' : 'Rider Sign In & Registration'}
              </Text>
            </View>
          </View>
          <LanguageToggle lang={lang} onChangeLang={onChangeLang} />
        </View>

        <PhoneOtpAuthCard
          role="rider"
          lang={lang}
          isConfigured={isConfigured}
          submitting={submitting}
          authError={authError}
          authNotice={authNotice}
          accentColor={RIDER_COLORS.teal}
          accentSoftColor={RIDER_COLORS.tealSoft}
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
    backgroundColor: RIDER_COLORS.bg,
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
    backgroundColor: RIDER_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
    color: RIDER_COLORS.text,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: RIDER_COLORS.teal,
  },
});
