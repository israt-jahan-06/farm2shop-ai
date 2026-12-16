import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TrendingDown, Volume2 } from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  BuyerOrder,
  formatCurrency,
  formatNumber,
  Language,
} from '@krishi/shared';
import { BuyerHeader } from '../components/BuyerHeader';

type BuyerInsightsScreenProps = {
  lang: Language;
  orders: BuyerOrder[];
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onMicPress: () => void;
  onSpeak: (text: string) => void;
};

export function BuyerInsightsScreen({
  lang,
  orders,
  isSpeaking,
  onChangeLang,
  onMicPress,
  onSpeak,
}: BuyerInsightsScreenProps) {
  const t = BUYER_TRANSLATIONS[lang].insights;
  const totalSpend = orders.reduce((sum, o) => sum + o.total, 0);
  const completedCount = orders.filter((o) => o.status === 'completed').length;
  const onTimeRate =
    orders.length > 0 ? Math.round((completedCount / orders.length) * 100) : 0;

  const chartItems = orders.slice(0, 7).map((o, idx) => ({
    key: o.id,
    label: o.code,
    amount: o.total,
    active: idx === 0,
  }));
  const maxSpend = Math.max(1, ...chartItems.map((d) => d.amount));
  const speechText = t.reportSpeech(totalSpend, onTimeRate);

  return (
    <View style={styles.screen}>
      <BuyerHeader
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onMicPress={onMicPress}
        onSpeakPress={() => onSpeak(speechText)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.pageTitle}>{t.title}</Text>
          <Text style={styles.pageSub}>{t.subtitle}</Text>
        </View>

        {/* Dark Primary (#08233F) Total Spend Hero */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>{t.weekSpendLabel}</Text>
          <Text style={styles.heroAmount}>{formatCurrency(totalSpend)}</Text>
          <Text style={styles.heroSub}>
            {lang === 'bn'
              ? `মোট ${formatNumber(orders.length)}টি অর্ডার`
              : `${formatNumber(orders.length)} total orders`}
          </Text>
        </View>

        {/* Order Spend Bar Chart */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.dailySpend}</Text>

          {chartItems.length === 0 ? (
            <Text style={styles.pageSub}>
              {lang === 'bn'
                ? 'অর্ডার তৈরি হলে খরচ এখানে দেখা যাবে।'
                : 'Spend breakdown appears once orders are placed.'}
            </Text>
          ) : (
            <View style={styles.chartRow}>
              {chartItems.map((item) => {
                const heightPct = Math.max(
                  18,
                  Math.round((item.amount / maxSpend) * 100)
                );
                return (
                  <View key={item.key} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${heightPct}%` },
                          item.active && styles.barFillActive,
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.dayLabel,
                        item.active && styles.dayLabelActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* 2 Metric Tiles */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>{t.onTime}</Text>
            <Text style={styles.metricVal}>{formatNumber(onTimeRate)}%</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>{t.quality}</Text>
            <Text style={styles.metricVal}>
              {formatNumber(completedCount)}/{formatNumber(orders.length)}
            </Text>
          </View>
        </View>

        {/* Light Secondary (#DFE9FB) Price Drop Alert */}
        <View style={styles.insightBox}>
          <TrendingDown color={BUYER_COLORS.navy} size={20} strokeWidth={2.3} />
          <View style={styles.insightText}>
            <Text style={styles.insightTitle}>{t.priceAlertTitle}</Text>
            <Text style={styles.insightSub}>{t.priceAlertSub}</Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.primaryBtn}
          onPress={() => onSpeak(speechText)}
        >
          <Volume2 color={BUYER_COLORS.white} size={18} strokeWidth={2.2} />
          <Text style={styles.primaryBtnText}>{t.readReport}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 92,
    gap: 14,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: BUYER_COLORS.navy,
    borderRadius: 22,
    padding: 20,
    gap: 6,
    ...buyerCardShadow,
  },
  heroLabel: {
    color: BUYER_COLORS.surfaceTint,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroAmount: {
    color: BUYER_COLORS.white,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSub: {
    color: BUYER_COLORS.surfaceTint,
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 22,
    padding: 18,
    gap: 16,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 118,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: 18,
    borderRadius: 9,
    backgroundColor: BUYER_COLORS.surfaceTint,
  },
  barFillActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  dayLabelActive: {
    color: BUYER_COLORS.navy,
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  metricVal: {
    fontSize: 24,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  insightBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  insightText: { flex: 1 },
  insightTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  insightSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
    marginTop: 2,
  },
  primaryBtn: {
    backgroundColor: BUYER_COLORS.navy,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    ...buyerCardShadow,
  },
  primaryBtnText: {
    color: BUYER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
