import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Star, Volume2 } from 'lucide-react-native';
import {
  buyerCardShadow,
  formatCurrency,
  formatNumber,
  Language,
  OrderReview,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTrip,
} from '@krishi/shared';
import { RiderHeader } from '../components/RiderHeader';

type RiderEarningsScreenProps = {
  lang: Language;
  trips: RiderTrip[];
  reviews: OrderReview[];
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
};

export function RiderEarningsScreen({
  lang,
  trips,
  reviews,
  isSpeaking,
  onChangeLang,
  onBack,
  onSpeak,
}: RiderEarningsScreenProps) {
  const e = RIDER_TRANSLATIONS[lang].earnings;
  const deliveredTrips = trips.filter((t) => t.stage === 'delivered');
  const pendingTrips = trips.filter((t) => t.stage !== 'delivered');
  const deliveredEarnings = deliveredTrips.reduce((sum, t) => sum + t.fee, 0);
  const pendingEarnings = pendingTrips.reduce((sum, t) => sum + t.fee, 0);
  const speechText = e.reportSpeech(deliveredEarnings, pendingEarnings);
  const avgRatingText =
    reviews.length > 0
      ? `${(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} (${formatNumber(reviews.length)})`
      : '—';

  return (
    <View style={styles.screen}>
      <RiderHeader
        title={e.title}
        subtitle={e.subtitle}
        showBack
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() => onSpeak(speechText)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>{e.weekLabel}</Text>
          <Text style={styles.heroAmount}>
            {formatCurrency(deliveredEarnings)}
          </Text>
          <Text style={styles.heroSub}>
            {e.tripsNote(deliveredTrips.length)}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{e.todayDeliveries}</Text>
            <Text style={styles.rowVal}>
              {formatCurrency(deliveredEarnings)}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>
              {lang === 'bn' ? 'চলমান ট্রিপের ফি' : 'Pending trip fees'}
            </Text>
            <Text style={[styles.rowVal, { color: RIDER_COLORS.teal }]}>
              +{formatCurrency(pendingEarnings)}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>
              {lang === 'bn' ? 'মোট সম্পন্ন ট্রিপ' : 'Completed trips'}
            </Text>
            <View style={styles.ratingRow}>
              <Text style={styles.rowVal}>
                {formatNumber(deliveredTrips.length)} / {formatNumber(trips.length)}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>{e.ratingLabel}</Text>
            <View style={styles.ratingRow}>
              <Star color={RIDER_COLORS.teal} fill={RIDER_COLORS.teal} size={15} />
              <Text style={styles.rowVal}>{avgRatingText}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.primaryBtn}
          onPress={() => onSpeak(speechText)}
        >
          <Volume2 color={RIDER_COLORS.white} size={18} strokeWidth={2.2} />
          <Text style={styles.primaryBtnText}>{e.readReport}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    gap: 14,
  },
  heroCard: {
    backgroundColor: RIDER_COLORS.teal,
    borderRadius: 22,
    padding: 20,
    gap: 6,
    ...buyerCardShadow,
  },
  heroLabel: {
    color: '#D4E6E5',
    fontSize: 12,
    fontWeight: '700',
  },
  heroAmount: {
    color: RIDER_COLORS.white,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSub: {
    color: '#D4E6E5',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: RIDER_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    ...buyerCardShadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: RIDER_COLORS.textSecondary,
  },
  rowVal: {
    fontSize: 15,
    fontWeight: '800',
    color: RIDER_COLORS.text,
  },
  divider: {
    height: 1,
    backgroundColor: RIDER_COLORS.border,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  primaryBtn: {
    backgroundColor: RIDER_COLORS.teal,
    borderRadius: 18,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: RIDER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
