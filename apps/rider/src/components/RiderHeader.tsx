import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowLeft, LogOut, Volume2, VolumeX } from 'lucide-react-native';
import {
  Language,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  TRANSLATIONS,
} from '@krishi/shared';

type RiderHeaderProps = {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  lang: Language;
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onBack?: () => void;
  onSpeakPress: () => void;
  onSignOut?: () => void;
};

export function RiderHeader({
  title,
  subtitle,
  showBack = false,
  lang,
  isSpeaking,
  onChangeLang,
  onBack,
  onSpeakPress,
  onSignOut,
}: RiderHeaderProps) {
  const r = RIDER_TRANSLATIONS[lang];
  const common = TRANSLATIONS[lang];

  return (
    <View style={styles.header}>
      <View style={styles.leftRow}>
        {showBack && onBack ? (
          <TouchableOpacity
            accessibilityLabel={common.goBackA11y}
            activeOpacity={0.75}
            style={styles.backBtn}
            onPress={onBack}
          >
            <ArrowLeft color={RIDER_COLORS.text} size={20} strokeWidth={2.2} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.titleCol}>
          <Text style={styles.title} numberOfLines={1}>
            {title ?? r.brand}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.rightRow}>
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

        <TouchableOpacity
          accessibilityLabel={isSpeaking ? common.stopAudioA11y : common.readScreenA11y}
          activeOpacity={0.8}
          style={[styles.speakerBtn, isSpeaking && styles.speakerBtnActive]}
          onPress={onSpeakPress}
        >
          {isSpeaking ? (
            <VolumeX color={RIDER_COLORS.white} size={17} strokeWidth={2.2} />
          ) : (
            <Volume2 color={RIDER_COLORS.teal} size={17} strokeWidth={2.2} />
          )}
        </TouchableOpacity>

        {onSignOut ? (
          <TouchableOpacity
            accessibilityLabel={lang === 'bn' ? 'সাইন আউট' : 'Sign out'}
            activeOpacity={0.8}
            style={styles.speakerBtn}
            onPress={onSignOut}
          >
            <LogOut color={RIDER_COLORS.teal} size={17} strokeWidth={2.2} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: RIDER_COLORS.surface,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: { flex: 1 },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: RIDER_COLORS.textMuted,
    marginTop: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langWrap: {
    flexDirection: 'row',
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 3,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
  },
  langBtn: {
    paddingHorizontal: 9,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: RIDER_COLORS.teal,
  },
  langText: {
    fontSize: 11,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  langTextActive: {
    color: RIDER_COLORS.white,
  },
  speakerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: RIDER_COLORS.surface,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerBtnActive: {
    backgroundColor: RIDER_COLORS.teal,
    borderColor: RIDER_COLORS.teal,
  },
});
