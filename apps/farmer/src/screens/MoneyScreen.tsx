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
  getOrderDisplay,
  heroShadow,
  Language,
  Order,
  OrderReview,
  PRODUCT_IMAGES,
  TRANSLATIONS,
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
  orders: Order[];
  reviews: OrderReview[];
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
  orders,
  reviews,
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

  const acceptedOrders = orders.filter((o) => o.status === 'accepted');
  const totalEarned = acceptedOrders.reduce((sum, o) => sum + o.payout, 0);
  const latestOrder = acceptedOrders[0] ?? null;
  const latestDisplay = latestOrder ? getOrderDisplay(latestOrder, lang) : null;
  const keptPct = acceptedOrders.length > 0 ? 100 : 0;
  const avgRatingText =
    reviews.length > 0
      ? `${(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} (${formatFarmerNumber(reviews.length, lang)})`
      : '—';

  const headerSubtitle =
    moneyTab === 'order'
      ? latestDisplay
        ? `${latestDisplay.crop} • ${latestDisplay.shop}`
        : f.subtitleOrder
      : f.subtitleWeek;
  const headerSpeech = m.reportSpeech(totalEarned, 0, totalEarned, keptPct);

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
            {/* Dark Green Hero Payment Card */}
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>{f.receivedLabel}</Text>
              <Text style={styles.profitBig}>
                {formatFarmerCurrency(latestOrder?.payout ?? 0, lang)}
              </Text>
              <Text style={styles.heroSub}>
                {latestDisplay
                  ? `${latestDisplay.crop} • ${formatFarmerNumber(latestOrder!.kg, lang)} ${TRANSLATIONS[lang].orders.kgUnit}`
                  : lang === 'bn'
                    ? 'এখনো কোনো নিশ্চিত অর্ডার নেই'
                    : 'No accepted orders yet'}
              </Text>
            </View>

            {/* White Calculation Card */}
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>{f.calcRow}</Text>
                <Text style={styles.rowVal}>
                  {formatFarmerCurrency(latestOrder?.payout ?? 0, lang)}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{f.ratingRow}</Text>
                <View style={styles.ratingRow}>
                  <Star color={COLORS.primary} fill={COLORS.primary} size={15} />
                  <Text style={styles.rowVal}>{avgRatingText}</Text>
                </View>
              </View>
            </View>

            {latestOrder ? (
              <View style={styles.peachCard}>
                <View style={styles.peachTitleRow}>
                  <AlertTriangle
                    color={COLORS.peachText}
                    size={18}
                    strokeWidth={2.3}
                  />
                  <Text style={styles.peachTitle}>{f.deductTitle}</Text>
                </View>
                <Text style={styles.peachBody}>
                  {latestDisplay?.shop} • {latestDisplay?.time}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.78}
                  style={styles.audioRow}
                  onPress={() => {
                    onToggleDamagePhoto();
                    onSpeak(headerSpeech);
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
                    source={PRODUCT_IMAGES[latestOrder.productId]}
                    style={styles.damageThumb}
                    resizeMode="cover"
                  />
                ) : null}
              </View>
            ) : null}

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
            {/* Weekly Summary from live Supabase orders */}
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
                {formatFarmerCurrency(totalEarned, lang)}
              </Text>
              <Text style={styles.heroSub}>
                {m.earnedLabel(formatFarmerCurrency(totalEarned, lang))} •{' '}
                {m.spentLabel(formatFarmerCurrency(0, lang))}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionHeading}>{m.breakdownTitle}</Text>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{m.totalEarned}</Text>
                <Text style={[styles.rowVal, { color: COLORS.primary }]}>
                  {formatFarmerCurrency(totalEarned, lang)}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>{m.spentSeedsTransport}</Text>
                <Text style={[styles.rowVal, { color: COLORS.peachText }]}>
                  {formatFarmerCurrency(0, lang)}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: COLORS.text }]}>
                  {m.netProfit}
                </Text>
                <Text style={[styles.rowVal, { color: COLORS.primaryDark }]}>
                  {formatFarmerCurrency(totalEarned, lang)}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionHeading}>{m.sourcesTitle}</Text>

              {acceptedOrders.length === 0 ? (
                <Text style={styles.sourceSub}>
                  {lang === 'bn'
                    ? 'কোনো নিশ্চিত অর্ডার পাওয়া যায়নি'
                    : 'No accepted orders yet'}
                </Text>
              ) : (
                acceptedOrders.map((order) => {
                  const d = getOrderDisplay(order, lang);
                  return (
                    <View key={order.id} style={styles.sourceRow}>
                      <View style={styles.sourceCol}>
                        <Text style={styles.sourceTitle}>
                          {d.crop} • {formatFarmerNumber(order.kg, lang)}{' '}
                          {TRANSLATIONS[lang].orders.kgUnit}
                        </Text>
                        <Text style={styles.sourceSub}>
                          {d.shop} • {d.time}
                        </Text>
                      </View>
                      <Text style={[styles.rowVal, { color: COLORS.primary }]}>
                        +{formatFarmerCurrency(order.payout, lang)}
                      </Text>
                    </View>
                  );
                })
              )}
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
