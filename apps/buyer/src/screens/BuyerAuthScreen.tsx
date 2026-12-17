import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Store } from 'lucide-react-native';
import {
  AuthActionResult,
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  Language,
  LanguageToggle,
  PhoneOtpAuthCard,
  PhoneOtpAuthInput,
} from '@krishi/shared';

type BuyerAuthScreenProps = {
  lang: Language;
  isConfigured: boolean;
  submitting: boolean;
  authError: string | null;
  authNotice: string | null;
  onChangeLang: (lang: Language) => void;
  onCompletePhoneAuth: (input: PhoneOtpAuthInput) => Promise<AuthActionResult>;
  onClearFeedback: () => void;
};

export function BuyerAuthScreen({
  lang,
  isConfigured,
  submitting,
  authError,
  authNotice,
  onChangeLang,
  onCompletePhoneAuth,
  onClearFeedback,
}: BuyerAuthScreenProps) {
  const b = BUYER_TRANSLATIONS[lang];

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
              <Store color="#FFFFFF" size={20} strokeWidth={2.2} />
            </View>
            <View>
              <Text style={styles.brandText}>{b.brand}</Text>
              <Text style={styles.badgeText}>
                {lang === 'bn' ? 'দোকান সাইন-ইন ও নিবন্ধন' : 'Store Sign In & Onboarding'}
              </Text>
            </View>
          </View>
          <LanguageToggle lang={lang} onChangeLang={onChangeLang} />
        </View>

        <PhoneOtpAuthCard
          role="buyer"
          lang={lang}
          isConfigured={isConfigured}
          submitting={submitting}
          authError={authError}
          authNotice={authNotice}
          accentColor={BUYER_COLORS.navy}
          accentSoftColor={BUYER_COLORS.navySoft}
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
    backgroundColor: BUYER_COLORS.bg,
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
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_COLORS.text,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
});
