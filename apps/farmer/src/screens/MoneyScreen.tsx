import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AlertTriangle, Star, Volume2 } from 'lucide-react-native';
import {
  cardShadow,
  COLORS,
  heroShadow,
  Language,
  PRODUCT_IMAGES,
  TRANSLATIONS,
  WEEKLY_EXPENSE,
  WEEKLY_INCOME,
} from '@krishi/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import {
  FARMER_COPY,
  formatFarmerCurrency,
  formatFarmerNumber,
} from '../farmerContent';

import { MoneyTab } from '../agent/types';

type MoneyScreenProps = {
  lang: Language;
  activeTab: MoneyTab;
  showDamagePhoto: boolean;
  isSpeaking: boolean;
  onChangeTab: (tab: MoneyTab) => void;
  onToggleDamagePhoto: () => void;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
  onDisputePress: () => void;
};

export function MoneyScreen({
  lang,
  activeTab,
  showDamagePhoto,
  isSpeaking,
  onChangeTab,
  onToggleDamagePhoto,
  onChangeLang,
  onBack,
  onSpeak,
  onDisputePress,
}: MoneyScreenProps) {
  const moneyTab = activeTab;
  const showPhoto = showDamagePhoto;

  const f = FARMER_COPY[lang].money;
  const m = TRANSLATIONS[lang].money;

  const profit = WEEKLY_INCOME - WEEKLY_EXPENSE;
  const keptPct = Math.round((profit / WEEKLY_INCOME) * 100);

  const headerSubtitle = moneyTab === 'order' ? f.subtitleOrder : f.subtitleWeek;
  const headerSpeech =
    moneyTab === 'order'
      ? f.speech
      : m.reportSpeech(WEEKLY_INCOME, WEEKLY_EXPENSE, profit, keptPct);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={f.title}
        subtitle={headerSubtitle}
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() => onSpeak(headerSpeech)}
      />

      {/* 2-Pill Toggle: This Order (07) | This Week (previous summary) */}
      <View style={styles.toggleWrap}>
        <View style={styles.toggleBar}>
          {(
            [
              { id: 'order', label: f.tabOrder },
              { id: 'week', label: f.tabWeek },
            ] as const
          ).map((tab) => {
            const active = moneyTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.82}
                style={[styles.toggleTab, active && styles.toggleTabActive]}
                onPress={() => onChangeTab(tab.id)}
              >
                <Text
                  style={[
                    styles.toggleText,
                    active && styles.toggleTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {moneyTab === 'order' ? (
          <>
            {/* Dark Green Hero Payment Card matching Screenshot 07 */}
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>{f.receivedLabel}</Text>
              <Text style={styles.profitBig}>{f.receivedAmount}</Text>
              <Text style={styles.heroSub}>{f.creditedNote}</Text>
            </View>

            {/* White Calculation & Rating Card */}
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>{f.calcRow}</Text>
                <Text style={styles.rowVal}>{f.calcVal}</Text>
              </View>

              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: COLORS.peachText }]}>
                  {f.damagedRow}
                </Text>
                <Text style={[styles.rowVal, { color: COLORS.peachText }]}>
                  {f.damagedVal}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{f.ratingRow}</Text>
                <View style={styles.ratingRow}>
                  <Star color={COLORS.primary} fill={COLORS.primary} size={15} />
                  <Text style={styles.rowVal}>{f.ratingVal}</Text>
                </View>
              </View>
            </View>

            {/* Soft Peach Deduction Explanation Card matching Screenshot 07 */}
            <View style={styles.peachCard}>
              <View style={styles.peachTitleRow}>
                <AlertTriangle
                  color={COLORS.peachText}
                  size={18}
                  strokeWidth={2.3}
                />
                <Text style={styles.peachTitle}>{f.deductTitle}</Text>
              </View>
              <Text style={styles.peachBody}>{f.deductBody}</Text>

              <TouchableOpacity
                activeOpacity={0.78}
                style={styles.audioRow}
                onPress={() => {
                  onToggleDamagePhoto();
                  onSpeak(f.speech);
                }}
              >
                <Volume2
                  color={COLORS.peachText}
                  size={16}
                  strokeWidth={2.3}
                />
                <Text style={styles.audioText}>{f.deductLink}</Text>
              </TouchableOpacity>

              {showPhoto ? (
                <Image
                  source={PRODUCT_IMAGES.tomato}
                  style={styles.damageThumb}
                  resizeMode="cover"
                />
              ) : null}
            </View>

            {/* Soft Sage Dispute Button */}
            <TouchableOpacity
              activeOpacity={0.84}
              style={styles.disputeBtn}
              onPress={onDisputePress}
            >
              <Text style={styles.disputeText}>{f.disputeBtn}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {/* Weekly Summary (preserved from previous design) */}
            <View style={styles.heroCard}>
              <View style={styles.weekHeroTop}>
                <Text style={styles.heroLabel}>{m.heroLabel}</Text>
                <View style={styles.keptPill}>
                  <Text style={styles.keptPillText}>
                    {m.keptSuffix(formatFarmerNumber(keptPct, lang))}
                  </Text>
                </View>
              </View>
              <Text style={styles.profitBig}>
                {formatFarmerCurrency(profit, lang)}
              </Text>
              <Text style={styles.heroSub}>
                {m.earnedLabel(formatFarmerCurrency(WEEKLY_INCOME, lang))} •{' '}
                {m.spentLabel(formatFarmerCurrency(WEEKLY_EXPENSE, lang))}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionHeading}>{m.breakdownTitle}</Text>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{m.totalEarned}</Text>
                <Text style={[styles.rowVal, { color: COLORS.primary }]}>
                  {formatFarmerCurrency(WEEKLY_INCOME, lang)}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{m.spentSeedsTransport}</Text>
                <Text style={[styles.rowVal, { color: COLORS.peachText }]}>
                  -{formatFarmerCurrency(WEEKLY_EXPENSE, lang)}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: COLORS.text }]}>
                  {m.netProfit}
                </Text>
                <Text style={[styles.rowVal, { color: COLORS.primaryDark }]}>
                  {formatFarmerCurrency(profit, lang)}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionHeading}>{m.sourcesTitle}</Text>

              <View style={styles.sourceRow}>
                <View style={styles.sourceCol}>
                  <Text style={styles.sourceTitle}>{m.cropDeliveries}</Text>
                  <Text style={styles.sourceSub}>{m.cropDeliveriesSub}</Text>
                </View>
                <Text style={[styles.rowVal, { color: COLORS.primary }]}>
                  +{formatFarmerCurrency(WEEKLY_INCOME, lang)}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.sourceRow}>
                <View style={styles.sourceCol}>
                  <Text style={styles.sourceTitle}>{m.seedsTransport}</Text>
                  <Text style={styles.sourceSub}>{m.seedsTransportSub}</Text>
                </View>
                <Text style={[styles.rowVal, { color: COLORS.peachText }]}>
                  -{formatFarmerCurrency(WEEKLY_EXPENSE, lang)}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.readReportBtn}
              onPress={() => onSpeak(headerSpeech)}
            >
              <Volume2 color={COLORS.white} size={18} strokeWidth={2.3} />
              <Text style={styles.readReportText}>{m.readAloud}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toggleWrap: {
    paddingHorizontal: 18,
    marginBottom: 14,
  },
  toggleBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  toggleTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
  },
  toggleTabActive: {
    backgroundColor: COLORS.surface,
    ...cardShadow,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  toggleTextActive: {
    color: COLORS.text,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 22,
    padding: 20,
    gap: 6,
    ...heroShadow,
  },
  weekHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  keptPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  keptPillText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  heroLabel: {
    color: '#D5E5D2',
    fontSize: 13,
    fontWeight: '700',
  },
  profitBig: {
    color: COLORS.white,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSub: {
    color: '#CFE0CD',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 18,
    gap: 12,
    ...cardShadow,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  rowVal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sourceCol: {
    flex: 1,
    gap: 2,
  },
  sourceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  sourceSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  peachCard: {
    backgroundColor: COLORS.peachBg,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  peachTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  peachTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.peachText,
  },
  peachBody: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  audioText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.peachText,
  },
  damageThumb: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    marginTop: 6,
  },
  disputeBtn: {
    backgroundColor: COLORS.primarySoft,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disputeText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  readReportBtn: {
    backgroundColor: COLORS.primaryDark,
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  readReportText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
});
