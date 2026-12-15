import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  CheckCircle2,
  Circle,
  PhoneCall,
} from 'lucide-react-native';
import {
  buyerCardShadow,
  DateTimeSchedulePicker,
  formatCurrency,
  formatNumber,
  getDefaultScheduleSelection,
  Language,
  QrVerifyBox,
  RatingReviewCard,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTrip,
  RouteMapCard,
  ScheduleSelection,
  SUPPORT_PHONE,
  useLiveLocation,
} from '@krishi/shared';
import { RiderHeader } from '../components/RiderHeader';

type RiderTripScreenProps = {
  lang: Language;
  trip: RiderTrip;
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
  onVerifyQr: (tripId: string) => Promise<void>;
  onUpdateSchedule: (tripId: string, slotEn: string, slotBn: string) => void;
  onSubmitReview: (trip: RiderTrip, rating: number, comment: string) => Promise<void>;
  onAdvanceStage: (tripId: string) => void;
};

export function RiderTripScreen({
  lang,
  trip,
  isSpeaking,
  onChangeLang,
  onBack,
  onSpeak,
  onVerifyQr,
  onUpdateSchedule,
  onSubmitReview,
  onAdvanceStage,
}: RiderTripScreenProps) {
  const r = RIDER_TRANSLATIONS[lang].route;
  const location = useLiveLocation('rider', lang);
  const [qrGateWarn, setQrGateWarn] = useState(false);
  const [tripSchedule, setTripSchedule] = useState<ScheduleSelection>(() => {
    const def = getDefaultScheduleSelection(0);
    return trip.pickupTime
      ? { ...def, en: trip.pickupTime, bn: trip.pickupTimeBn || trip.pickupTime }
      : def;
  });

  const stepDone = {
    s1: Boolean(trip.riderQrVerified) || trip.stage !== 'assigned',
    s2: trip.stage === 'in_transit' || trip.stage === 'delivered',
    s3: trip.stage === 'delivered',
    s4: trip.stage === 'delivered',
  };

  const ctaLabel =
    trip.stage === 'assigned'
      ? r.ctaAssigned
      : trip.stage === 'picked_up'
        ? r.ctaPickedUp
        : trip.stage === 'in_transit'
          ? r.ctaInTransit
          : r.ctaDelivered;

  const progress =
    trip.stage === 'delivered'
      ? 0.9
      : trip.stage === 'in_transit'
        ? 0.65
        : trip.stage === 'picked_up'
          ? 0.4
          : 0.2;

  return (
    <View style={styles.screen}>
      <RiderHeader
        title={r.title}
        subtitle={r.subtitle(trip.code)}
        showBack
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() =>
          onSpeak(
            `${lang === 'bn' ? trip.cropBn : trip.crop}, ${trip.kg} ${
              lang === 'bn' ? 'কেজি' : 'kg'
            }. ${ctaLabel}`
          )
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Mapbox-powered Farmer -> Rider -> Buyer Route Card + Street Directions */}
        <RouteMapCard
          lang={lang}
          badgeLabel={
            lang === 'bn'
              ? `${trip.farmerNameBn} → ${trip.buyerNameBn}`
              : `${trip.farmerName} → ${trip.buyerName}`
          }
          originLabel={r.farmLabel}
          destinationLabel={r.storeLabel}
          distanceLabel={`${formatNumber(trip.distanceKm)} ${lang === 'bn' ? 'কিমি' : 'km'}`}
          accentColor={RIDER_COLORS.teal}
          softColor={RIDER_COLORS.surfaceTint}
          borderColor={RIDER_COLORS.border}
          riderCoords={location.coords}
          progress={progress}
          showDirections={trip.stage !== 'delivered'}
          onSpeakDirection={onSpeak}
        />

        {/* Rider Pickup / Delivery Date & Time */}
        <DateTimeSchedulePicker
          lang={lang}
          value={tripSchedule}
          onChange={(next) => {
            setTripSchedule(next);
            onUpdateSchedule(trip.id, next.en, next.bn);
          }}
          title={
            lang === 'bn'
              ? 'পিকআপ ও ডেলিভারির সময়সূচি'
              : 'Pickup & Delivery Schedule'
          }
          accentColor={RIDER_COLORS.teal}
          softColor={RIDER_COLORS.surfaceTint}
          borderColor={RIDER_COLORS.border}
        />

        {/* Valid QR Crate Verification */}
        <QrVerifyBox
          lang={lang}
          orderId={trip.id}
          crop={trip.crop}
          kg={trip.kg}
          lotCode={trip.lotCode}
          qrPayload={trip.qrPayload}
          isVerified={Boolean(trip.riderQrVerified)}
          verifiedAt={trip.riderQrVerifiedAt}
          accentColor={RIDER_COLORS.teal}
          softColor={RIDER_COLORS.surfaceTint}
          borderColor={RIDER_COLORS.border}
          title={
            lang === 'bn'
              ? `লট QR যাচাই • ${formatCurrency(trip.fee)}`
              : `Lot QR Verification • ${formatCurrency(trip.fee)}`
          }
          subtitle={r.qrSub}
          showQrPreview
          onVerifySuccess={async () => {
            setQrGateWarn(false);
            await onVerifyQr(trip.id);
          }}
        />

        {/* 4-Step Transport Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{r.stepsTitle}</Text>

          {[
            { label: r.step1, done: stepDone.s1 },
            { label: r.step2, done: stepDone.s2 },
            { label: r.step3, done: stepDone.s3 },
            { label: r.step4, done: stepDone.s4 },
          ].map((step) => (
            <View key={step.label} style={styles.stepRow}>
              {step.done ? (
                <CheckCircle2 color={RIDER_COLORS.teal} size={19} strokeWidth={2.4} />
              ) : (
                <Circle color={RIDER_COLORS.textMuted} size={19} strokeWidth={2} />
              )}
              <Text
                style={[styles.stepText, step.done && styles.stepTextDone]}
              >
                {step.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Quick 1-Tap Call Farmer / Call Buyer */}
        <View style={styles.callRow}>
          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.callBtn}
            onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
          >
            <PhoneCall color={RIDER_COLORS.teal} size={16} strokeWidth={2.2} />
            <Text style={styles.callBtnText}>{r.callFarmer}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.callBtn}
            onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
          >
            <PhoneCall color={RIDER_COLORS.teal} size={16} strokeWidth={2.2} />
            <Text style={styles.callBtnText}>{r.callBuyer}</Text>
          </TouchableOpacity>
        </View>

        {qrGateWarn && trip.stage === 'assigned' && !trip.riderQrVerified ? (
          <View style={styles.warnBanner}>
            <Text style={styles.warnBannerText}>
              {lang === 'bn'
                ? 'পণ্য তোলার আগে উপরে লট QR কোড যাচাই করুন।'
                : 'Please verify the farmer lot QR code above before confirming pickup.'}
            </Text>
          </View>
        ) : null}

        {/* Advance Transport Stage CTA */}
        <TouchableOpacity
          activeOpacity={0.88}
          style={[
            styles.primaryBtn,
            trip.stage === 'delivered' && styles.primaryBtnDone,
          ]}
          onPress={() => {
            if (trip.stage === 'assigned' && !trip.riderQrVerified) {
              setQrGateWarn(true);
              return;
            }
            setQrGateWarn(false);
            onAdvanceStage(trip.id);
          }}
        >
          <Text style={styles.primaryBtnText}>{ctaLabel}</Text>
        </TouchableOpacity>

        {trip.stage === 'delivered' ? (
          <RatingReviewCard
            lang={lang}
            title={
              lang === 'bn'
                ? 'ক্রেতা / দোকানের অভিজ্ঞতা মূল্যায়ন করুন'
                : 'Rate Buyer / Store Handover'
            }
            subtitle={
              lang === 'bn'
                ? `${trip.buyerNameBn} • ডেলিভারি গ্রহণ ও আচরণ সম্পর্কে জানান`
                : `${trip.buyerName} • Share feedback on drop-off & receiving`
            }
            accentColor={RIDER_COLORS.teal}
            softColor={RIDER_COLORS.surfaceTint}
            borderColor={RIDER_COLORS.border}
            onSubmit={(rating, comment) => onSubmitReview(trip, rating, comment)}
          />
        ) : null}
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
  mapCard: {
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pinBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RIDER_COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  pinText: {
    fontSize: 12,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  pinBoxDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RIDER_COLORS.teal,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  pinTextLight: {
    fontSize: 12,
    fontWeight: '800',
    color: RIDER_COLORS.white,
  },
  trackLine: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dash: {
    flex: 1,
    height: 3,
    backgroundColor: RIDER_COLORS.borderStrong,
    borderRadius: 2,
  },
  truckDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: RIDER_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeInfoText: {
    fontSize: 13,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
    flex: 1,
  },
  routeDistance: {
    fontSize: 13,
    fontWeight: '800',
    color: RIDER_COLORS.textSecondary,
  },
  qrCard: {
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
  qrIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: RIDER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTextCol: { flex: 1 },
  qrTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: RIDER_COLORS.text,
  },
  qrSub: {
    fontSize: 12,
    fontWeight: '600',
    color: RIDER_COLORS.textMuted,
    marginTop: 1,
  },
  feeBadge: {
    fontSize: 16,
    fontWeight: '900',
    color: RIDER_COLORS.teal,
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
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepText: {
    fontSize: 13,
    fontWeight: '600',
    color: RIDER_COLORS.textSecondary,
    flex: 1,
  },
  stepTextDone: {
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  callRow: {
    flexDirection: 'row',
    gap: 10,
  },
  callBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: RIDER_COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: RIDER_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  callBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: RIDER_COLORS.teal,
  },
  primaryBtn: {
    backgroundColor: RIDER_COLORS.teal,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    ...buyerCardShadow,
  },
  primaryBtnDone: {
    backgroundColor: RIDER_COLORS.tealMid,
  },
  primaryBtnText: {
    color: RIDER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  warnBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  warnBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
