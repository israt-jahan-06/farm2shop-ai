import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowRight, MapPin, Truck } from 'lucide-react-native';
import {
  buyerCardShadow,
  formatCurrency,
  formatNumber,
  Language,
  PRODUCT_IMAGES,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTrip,
  UserProfile,
} from '@krishi/shared';
import { RiderHeader } from '../components/RiderHeader';

type RiderHomeScreenProps = {
  lang: Language;
  profile: UserProfile | null;
  trips: RiderTrip[];
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onSpeak: (text: string) => void;
  onSignOut: () => void;
  onOpenTrip: (tripId: string) => void;
};

export function RiderHomeScreen({
  lang,
  profile,
  trips,
  isSpeaking,
  onChangeLang,
  onSpeak,
  onSignOut,
  onOpenTrip,
}: RiderHomeScreenProps) {
  const h = RIDER_TRANSLATIONS[lang].home;
  const activeTrip = trips.find((t) => t.stage !== 'delivered') ?? trips[0];
  const pendingCount = trips.filter((t) => t.stage !== 'delivered').length;
  const deliveredEarnings = trips
    .filter((t) => t.stage === 'delivered')
    .reduce((sum, t) => sum + t.fee, 0);

  const getStageLabel = (stage: RiderTrip['stage']) => {
    if (stage === 'picked_up') return h.stagePickedUp;
    if (stage === 'in_transit') return h.stageInTransit;
    if (stage === 'delivered') return h.stageDelivered;
    return h.stageAssigned;
  };

  return (
    <View style={styles.screen}>
      <RiderHeader
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onSpeakPress={() => onSpeak(h.guideSpeech)}
        onSignOut={onSignOut}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.greeting}>
            {profile?.fullName
              ? lang === 'bn'
                ? `স্বাগতম, ${profile.fullName}`
                : `Welcome, ${profile.fullName}`
              : h.greeting}
          </Text>
          <Text style={styles.vehicle}>
            {profile?.vehicleInfo ||
              (lang === 'bn' ? 'পিকআপ ভ্যান' : 'Pickup Van')}
          </Text>
        </View>

        {/* 2 Soft Teal KPI Cards */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{h.todayTrips}</Text>
            <Text style={styles.kpiValue}>0{formatNumber(pendingCount)}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{h.todayIncome}</Text>
            <Text style={styles.kpiValue}>
              {formatCurrency(deliveredEarnings)}
            </Text>
          </View>
        </View>

        {/* Deep Teal Active Trip Hero Card */}
        {activeTrip ? (
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroTag}>
                <Truck color={RIDER_COLORS.teal} size={13} strokeWidth={2.4} />
                <Text style={styles.heroTagText}>
                  {h.activeTripTag} • {activeTrip.code}
                </Text>
              </View>
              <Text style={styles.heroFee}>
                {formatCurrency(activeTrip.fee)}
              </Text>
            </View>

            <View style={styles.heroCropRow}>
              <Image
                source={PRODUCT_IMAGES[activeTrip.productId]}
                style={styles.heroThumb}
                resizeMode="cover"
              />
              <View style={styles.heroCropInfo}>
                <Text style={styles.heroCropTitle}>
                  {lang === 'bn' ? activeTrip.cropBn : activeTrip.crop}
                </Text>
                <Text style={styles.heroCropSub}>
                  {h.cratesKg(activeTrip.crates, activeTrip.kg)}
                </Text>
              </View>
            </View>

            <View style={styles.routeBox}>
              <View style={styles.routeItem}>
                <MapPin color="#A9D4D1" size={15} strokeWidth={2.3} />
                <Text style={styles.routeText} numberOfLines={1}>
                  {h.fromLabel}:{' '}
                  {lang === 'bn'
                    ? activeTrip.farmerNameBn
                    : activeTrip.farmerName}{' '}
                  ({lang === 'bn' ? activeTrip.farmerPlaceBn : activeTrip.farmerPlace})
                </Text>
              </View>
              <View style={styles.routeItem}>
                <MapPin color="#FDE68A" size={15} strokeWidth={2.3} />
                <Text style={styles.routeText} numberOfLines={1}>
                  {h.toLabel}:{' '}
                  {lang === 'bn' ? activeTrip.buyerNameBn : activeTrip.buyerName}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.heroCta}
              onPress={() => onOpenTrip(activeTrip.id)}
            >
              <Text style={styles.heroCtaText}>{h.openTripBtn}</Text>
              <ArrowRight color={RIDER_COLORS.teal} size={18} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.tripCard}>
            <View style={styles.tripBody}>
              <Text style={styles.tripTitle}>
                {lang === 'bn' ? 'এখনো কোনো ট্রিপ নেই' : 'No assigned trips yet'}
              </Text>
              <Text style={styles.tripMeta}>
                {lang === 'bn'
                  ? 'কৃষক অর্ডার গ্রহণ করলে এখানে ট্রিপ দেখা যাবে।'
                  : 'Accepted farm orders will appear here automatically.'}
              </Text>
            </View>
          </View>
        )}

        {/* Scheduled Trips List */}
        <Text style={styles.sectionTitle}>{h.upcomingTitle}</Text>

        {trips.map((trip) => {
          const delivered = trip.stage === 'delivered';
          return (
            <TouchableOpacity
              key={trip.id}
              activeOpacity={0.84}
              style={styles.tripCard}
              onPress={() => onOpenTrip(trip.id)}
            >
              <Image
                source={PRODUCT_IMAGES[trip.productId]}
                style={styles.tripThumb}
                resizeMode="cover"
              />
              <View style={styles.tripBody}>
                <View style={styles.tripTopRow}>
                  <Text style={styles.tripCode}>{trip.code}</Text>
                  <View
                    style={[
                      styles.stagePill,
                      delivered ? styles.stagePillDone : styles.stagePillPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stageText,
                        delivered ? styles.stageTextDone : styles.stageTextPending,
                      ]}
                    >
                      {getStageLabel(trip.stage)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.tripTitle}>
                  {lang === 'bn' ? trip.cropBn : trip.crop} •{' '}
                  {formatNumber(trip.kg)} {lang === 'bn' ? 'কেজি' : 'kg'}
                </Text>
                <Text style={styles.tripMeta} numberOfLines={1}>
                  {lang === 'bn' ? trip.farmerNameBn : trip.farmerName} →{' '}
                  {lang === 'bn' ? trip.buyerNameBn : trip.buyerName}
                </Text>
              </View>
              <Text style={styles.tripFee}>{formatCurrency(trip.fee)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 22,
    gap: 14,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    letterSpacing: -0.4,
  },
  vehicle: {
    fontSize: 12,
    fontWeight: '600',
    color: RIDER_COLORS.textMuted,
    marginTop: 2,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 15,
    gap: 4,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: RIDER_COLORS.textSecondary,
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '900',
    color: RIDER_COLORS.teal,
  },
  heroCard: {
    backgroundColor: RIDER_COLORS.teal,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    ...buyerCardShadow,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RIDER_COLORS.surfaceTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  heroFee: {
    color: RIDER_COLORS.white,
    fontSize: 20,
    fontWeight: '900',
  },
  heroCropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroThumb: {
    width: 56,
    height: 56,
    borderRadius: 15,
    backgroundColor: RIDER_COLORS.white,
  },
  heroCropInfo: { flex: 1 },
  heroCropTitle: {
    color: RIDER_COLORS.white,
    fontSize: 19,
    fontWeight: '800',
  },
  heroCropSub: {
    color: '#CBE2E0',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  routeBox: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    padding: 12,
    gap: 7,
  },
  routeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeText: {
    color: RIDER_COLORS.white,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  heroCta: {
    backgroundColor: RIDER_COLORS.surfaceTint,
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroCtaText: {
    color: RIDER_COLORS.teal,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    marginTop: 2,
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: RIDER_COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    ...buyerCardShadow,
  },
  tripThumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  tripBody: { flex: 1, gap: 3 },
  tripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripCode: {
    fontSize: 12,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  stagePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  stagePillPending: {
    backgroundColor: RIDER_COLORS.amberBg,
  },
  stagePillDone: {
    backgroundColor: RIDER_COLORS.surfaceTint,
  },
  stageText: {
    fontSize: 10,
    fontWeight: '800',
  },
  stageTextPending: {
    color: RIDER_COLORS.amberText,
  },
  stageTextDone: {
    color: RIDER_COLORS.teal,
  },
  tripTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RIDER_COLORS.text,
  },
  tripMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: RIDER_COLORS.textMuted,
  },
  tripFee: {
    fontSize: 15,
    fontWeight: '900',
    color: RIDER_COLORS.teal,
  },
});
