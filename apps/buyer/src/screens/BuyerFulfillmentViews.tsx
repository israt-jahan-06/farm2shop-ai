import React, { useState } from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  Check,
  Heart,
  Minus,
  Package,
  PhoneCall,
  Plus,
  QrCode,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  BuyerOrder,
  BuyerOrderFlow,
  FarmerMatch,
  formatCurrency,
  formatNumber,
  Language,
  PRODUCT_IMAGES,
  RouteMapCard,
  SUPPORT_PHONE,
} from '@krishi/shared';

type TrackViewProps = {
  lang: Language;
  order: BuyerOrder;
  onChangeFlow: (flow: BuyerOrderFlow, orderId?: string) => void;
};

export function BuyerTrackView({ lang, order, onChangeFlow }: TrackViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const progress =
    order.stage === 'delivered'
      ? 0.9
      : order.stage === 'on_the_way'
        ? 0.65
        : 0.3;

  return (
    <>
      {/* Mapbox-powered Route Map Card */}
      <RouteMapCard
        lang={lang}
        badgeLabel={oT.routeMapLabel}
        originLabel={oT.boguraLabel}
        destinationLabel={lang === 'bn' ? 'দোকান' : 'Store'}
        distanceLabel={oT.mins(order.etaMins || 18)}
        accentColor={BUYER_COLORS.navy}
        softColor={BUYER_COLORS.surfaceTint}
        borderColor={BUYER_COLORS.border}
        progress={progress}
      />

      {/* Dark Primary (#08233F) ETA Hero Card */}
      <View style={styles.etaCard}>
        <View style={styles.etaTopRow}>
          <View>
            <Text style={styles.etaLabel}>{oT.arrivingIn}</Text>
            <Text style={styles.etaBig}>
              {oT.mins(order.etaMins || 18)}
            </Text>
          </View>
          <View style={styles.etaTimeBadge}>
            <Text style={styles.etaTimeText}>{oT.etaClock}</Text>
          </View>
        </View>
      </View>

      {/* Driver Card */}
      <View style={styles.card}>
        <View style={styles.driverRow}>
          <View style={styles.driverAvatar}>
            <Truck color={BUYER_COLORS.navy} size={22} strokeWidth={2.2} />
          </View>
          <View style={styles.driverBody}>
            <Text style={styles.driverTitle}>{oT.driverTitle}</Text>
            <Text style={styles.driverSub}>{oT.driverSub}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* 3 Interactive Checklist Rows */}
        <View style={styles.stepsList}>
          <View style={styles.stepRow}>
            <Check color={BUYER_COLORS.navy} size={17} strokeWidth={2.4} />
            <Text style={styles.stepText}>{oT.step1}</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.stepRow}
            onPress={() => onChangeFlow('receive', order.id)}
          >
            <QrCode color={BUYER_COLORS.navy} size={17} strokeWidth={2.2} />
            <Text style={styles.stepTextLink}>{oT.step2}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.stepRow}
            onPress={() => onChangeFlow('receive', order.id)}
          >
            <Package color={BUYER_COLORS.textMuted} size={17} strokeWidth={2.1} />
            <Text style={styles.stepTextMuted}>{oT.step3}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.primaryBtn}
        onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
      >
        <View style={styles.btnIconRow}>
          <PhoneCall color={BUYER_COLORS.white} size={17} strokeWidth={2.2} />
          <Text style={styles.primaryBtnText}>{oT.callDriverBtn}</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.84}
        style={styles.secondaryBtn}
        onPress={() => onChangeFlow('receive', order.id)}
      >
        <Text style={styles.secondaryBtnText}>{oT.receiveNowBtn}</Text>
      </TouchableOpacity>
    </>
  );
}

type ReceiveViewProps = {
  lang: Language;
  order: BuyerOrder;
  onConfirmPay: () => void;
};

export function BuyerReceiveView({ lang, order, onConfirmPay }: ReceiveViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const [qrVerified, setQrVerified] = useState(true);
  const [spoiledKg, setSpoiledKg] = useState(0);

  const goodKg = Math.max(0, order.kg - spoiledKg);
  const unitPrice = order.kg > 0 ? Math.round(order.total / order.kg) : 0;
  const creditAmount = spoiledKg * unitPrice;

  return (
    <>
      {/* QR Lot Verification Banner */}
      <TouchableOpacity
        activeOpacity={0.84}
        style={styles.qrBanner}
        onPress={() => setQrVerified((v) => !v)}
      >
        <View style={styles.qrIconBox}>
          <QrCode color={BUYER_COLORS.navy} size={22} strokeWidth={2.2} />
        </View>
        <View style={styles.qrTextCol}>
          <Text style={styles.qrTitle}>{oT.qrBannerTitle}</Text>
          <Text style={styles.qrSub}>{oT.qrBannerSub}</Text>
        </View>
        {qrVerified ? (
          <View style={styles.verifiedPill}>
            <Text style={styles.verifiedText}>{oT.qrVerifiedBadge}</Text>
          </View>
        ) : null}
      </TouchableOpacity>

      {/* Dynamic Order Quality Counter */}
      <View style={styles.card}>
        <View style={styles.qcRow}>
          <View style={styles.qcLeft}>
            <Text style={styles.qcTitle}>
              {lang === 'bn' ? order.titleBn : order.title}
            </Text>
            <Text style={styles.qcSub}>{oT.deliveredLabel(order.kg)}</Text>
          </View>

          <View style={styles.qcBadges}>
            <View style={styles.goodBox}>
              <Text style={styles.goodLabel}>{oT.goodLabel}</Text>
              <Text style={styles.goodVal}>{formatNumber(goodKg)}</Text>
            </View>

            <View style={styles.spoiledBox}>
              <Text style={styles.spoiledLabel}>{oT.spoiledLabel}</Text>
              <View style={styles.miniStepRow}>
                <TouchableOpacity
                  onPress={() => setSpoiledKg((v) => Math.max(0, v - 1))}
                >
                  <Minus color={BUYER_COLORS.peachText} size={14} strokeWidth={2.5} />
                </TouchableOpacity>
                <Text style={styles.spoiledVal}>
                  {formatNumber(spoiledKg)}
                </Text>
                <TouchableOpacity
                  onPress={() => setSpoiledKg((v) => Math.min(order.kg, v + 1))}
                >
                  <Plus color={BUYER_COLORS.peachText} size={14} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Photo Evidence Card */}
      <View style={styles.photoCard}>
        <Image
          source={PRODUCT_IMAGES[order.productId]}
          style={styles.photoThumb}
          resizeMode="cover"
        />
        <View style={styles.photoBody}>
          <Text style={styles.photoTitle}>{oT.photoCardTitle}</Text>
          <Text style={styles.photoSub}>{oT.photoCardSub}</Text>
          <View style={styles.photoBadge}>
            <Camera color={BUYER_COLORS.navy} size={13} strokeWidth={2.2} />
            <Text style={styles.photoBadgeText}>{oT.photoStatus}</Text>
          </View>
        </View>
      </View>

      {/* Auto Credit Box */}
      <View style={styles.creditBox}>
        <View style={styles.creditTopRow}>
          <Text style={styles.creditLabel}>{oT.creditLabel}</Text>
          <Text style={styles.creditVal}>{formatCurrency(creditAmount)}</Text>
        </View>
        <Text style={styles.creditSub}>{oT.creditSub}</Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.primaryBtn}
        onPress={onConfirmPay}
      >
        <Text style={styles.primaryBtnText}>{oT.confirmPayBtn}</Text>
      </TouchableOpacity>
    </>
  );
}

type SupplierViewProps = {
  lang: Language;
  farmer: FarmerMatch;
  onSubmitReview: () => void;
};

export function BuyerSupplierView({
  lang,
  farmer,
  onSubmitReview,
}: SupplierViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const [stars, setStars] = useState(5);
  const [favorite, setFavorite] = useState(true);
  const [note, setNote] = useState('');

  return (
    <>
      {/* Farmer Header Card */}
      <View style={styles.card}>
        <View style={styles.supplierTop}>
          <Image
            source={PRODUCT_IMAGES.tomato}
            style={styles.supplierAvatar}
            resizeMode="cover"
          />
          <View style={styles.supplierInfo}>
            <Text style={styles.supplierName}>
              {lang === 'bn' ? farmer.nameBn : farmer.name}
            </Text>
            <Text style={styles.supplierLoc}>{oT.supplierLocation}</Text>
            <View style={styles.verifiedRow}>
              <ShieldCheck color={BUYER_COLORS.navy} size={14} strokeWidth={2.3} />
              <Text style={styles.verifiedFarmerText}>{oT.verifiedFarmer}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.favBtn}
            onPress={() => setFavorite((v) => !v)}
          >
            <Heart
              color={BUYER_COLORS.navy}
              fill={favorite ? BUYER_COLORS.navy : 'transparent'}
              size={20}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3-Column Light Secondary (#DFE9FB) Stats Box */}
      <View style={styles.statsBanner}>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{farmer.rating}</Text>
          <Text style={styles.statLabel}>{oT.statRating}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{formatNumber(farmer.deliveries)}</Text>
          <Text style={styles.statLabel}>{oT.statDeliveries}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>98%</Text>
          <Text style={styles.statLabel}>{oT.statOnTime}</Text>
        </View>
      </View>

      {/* Supply Info Card */}
      <View style={styles.supplyRowCard}>
        <View>
          <Text style={styles.supplyTitle}>{oT.supplyGrade}</Text>
          <Text style={styles.supplySub}>{oT.supplyCap}</Text>
        </View>
        <Text style={styles.supplyPrice}>
          {formatCurrency(farmer.pricePerKg)}/{oT.kgUnit}
        </Text>
      </View>

      {/* Star Rating & Review Card */}
      <View style={styles.card}>
        <Text style={styles.rateTitle}>{oT.ratePrompt}</Text>
        <Text style={styles.rateHint}>{oT.rateHint}</Text>

        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((value) => (
            <TouchableOpacity
              key={value}
              activeOpacity={0.75}
              onPress={() => setStars(value)}
            >
              <Star
                color={BUYER_COLORS.navy}
                fill={value <= stars ? BUYER_COLORS.navy : 'transparent'}
                size={30}
                strokeWidth={2}
              />
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={oT.reviewPlaceholder}
          placeholderTextColor={BUYER_COLORS.textMuted}
          style={styles.reviewInput}
        />
      </View>

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.primaryBtn}
        onPress={onSubmitReview}
      >
        <Text style={styles.primaryBtnText}>{oT.submitReviewBtn}</Text>
      </TouchableOpacity>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  divider: {
    height: 1,
    backgroundColor: BUYER_COLORS.border,
  },
  mapCard: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  mapTag: {
    alignSelf: 'flex-start',
    backgroundColor: BUYER_COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pinBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BUYER_COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  pinText: {
    fontSize: 11,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  pinBoxDark: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BUYER_COLORS.navy,
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  dashedTrack: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dashSegment: {
    flex: 1,
    height: 3,
    backgroundColor: BUYER_COLORS.borderStrong,
    borderRadius: 2,
  },
  waypointDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: BUYER_COLORS.surface,
    borderWidth: 1.5,
    borderColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waypointNum: {
    fontSize: 10,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  movingTruck: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaCard: {
    backgroundColor: BUYER_COLORS.navy,
    borderRadius: 20,
    padding: 18,
  },
  etaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  etaLabel: {
    color: BUYER_COLORS.surfaceTint,
    fontSize: 12,
    fontWeight: '700',
  },
  etaBig: {
    color: BUYER_COLORS.white,
    fontSize: 28,
    fontWeight: '900',
    marginTop: 2,
  },
  etaTimeBadge: {
    backgroundColor: 'rgba(223, 233, 251, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  etaTimeText: {
    color: BUYER_COLORS.surfaceTint,
    fontSize: 13,
    fontWeight: '800',
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  driverAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverBody: { flex: 1 },
  driverTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  driverSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 2,
  },
  callCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsList: { gap: 10 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  stepTextLink: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    textDecorationLine: 'underline',
  },
  stepTextMuted: {
    fontSize: 13,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  btnIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryBtn: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  secondaryBtnText: {
    color: BUYER_COLORS.navy,
    fontSize: 14,
    fontWeight: '800',
  },

  qrBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  qrIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTextCol: { flex: 1 },
  qrTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  qrSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
    marginTop: 1,
  },
  verifiedPill: {
    backgroundColor: BUYER_COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  verifiedText: {
    color: BUYER_COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  qcRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  qcLeft: { flex: 1 },
  qcTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  qcSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 2,
  },
  qcBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  goodBox: {
    minWidth: 68,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  goodLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  goodVal: {
    fontSize: 16,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  spoiledBox: {
    minWidth: 78,
    backgroundColor: BUYER_COLORS.peachBg,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  spoiledLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: BUYER_COLORS.peachText,
  },
  miniStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  spoiledVal: {
    fontSize: 15,
    fontWeight: '900',
    color: BUYER_COLORS.peachText,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  photoThumb: {
    width: 62,
    height: 62,
    borderRadius: 14,
  },
  photoBody: { flex: 1, gap: 3 },
  photoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  photoSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  photoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  photoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  creditBox: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  creditTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  creditLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  creditVal: {
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  creditSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
  },

  supplierTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  supplierAvatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
  },
  supplierInfo: { flex: 1, gap: 2 },
  supplierName: {
    fontSize: 18,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  supplierLoc: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  verifiedFarmerText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  favBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsBanner: {
    flexDirection: 'row',
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statVal: {
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  supplyRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  supplyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  supplySub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 2,
  },
  supplyPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  rateTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    textAlign: 'center',
  },
  rateHint: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    textAlign: 'center',
    marginTop: -8,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  reviewInput: {
    backgroundColor: BUYER_COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    fontWeight: '600',
    color: BUYER_COLORS.navy,
  },

  primaryBtn: {
    backgroundColor: BUYER_COLORS.navy,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    ...buyerCardShadow,
  },
  primaryBtnText: {
    color: BUYER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
