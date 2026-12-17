import React, { useState } from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  Check,
  Clock,
  Heart,
  Minus,
  Package,
  PhoneCall,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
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
  HarvestListing,
  Language,
  OrderReview,
  PRODUCT_IMAGES,
  QrVerifyBox,
  RatingReviewCard,
  RouteMapCard,
  SUPPORT_PHONE,
  UserRole,
} from '@krishi/shared';

type TrackViewProps = {
  lang: Language;
  order: BuyerOrder;
  harvests: HarvestListing[];
  onAssignFarmerOffer: (orderId: string, harvest: HarvestListing) => Promise<void>;
  onChangeFlow: (flow: BuyerOrderFlow, orderId?: string) => void;
};

export function BuyerTrackView({
  lang,
  order,
  harvests,
  onAssignFarmerOffer,
  onChangeFlow,
}: TrackViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const [mountNowMs] = useState(() => Date.now());
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const isAwaitingFarmer =
    order.total <= 0 || order.farmerName === 'Awaiting farmer offer';
  const isPreparing = !isAwaitingFarmer && (order.stage === 'preparing' || order.stage === 'scheduled');
  const isOnTheWay = order.stage === 'on_the_way' || order.stage === 'delivered';

  const matchingHarvests = harvests.filter((h) => {
    const titleEn = order.title.toLowerCase();
    const titleBn = order.titleBn.toLowerCase();
    const cropEn = h.crop.toLowerCase();
    const cropBn = h.cropBn.toLowerCase();
    return (
      titleEn.includes(cropEn) ||
      titleBn.includes(cropBn) ||
      h.productId === order.productId
    );
  });

  if (isAwaitingFarmer) {
    return (
      <>
        <View style={styles.etaCard}>
          <View style={styles.etaTopRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.etaLabel}>
                {lang === 'bn' ? 'চাহিদার অবস্থা' : 'Request Status'}
              </Text>
              <Text style={styles.statusHeroTitle}>
                {lang === 'bn'
                  ? 'কৃষকের অফারের অপেক্ষায়'
                  : 'Waiting for Matching Farmer'}
              </Text>
            </View>
            <View style={styles.etaTimeBadge}>
              <Clock color={BUYER_COLORS.white} size={16} />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.qcTitle}>
            {lang === 'bn' ? order.titleBn : order.title} •{' '}
            {formatNumber(order.kg)} {oT.kgUnit}
          </Text>
          <Text style={styles.qcSub}>
            {lang === 'bn' ? order.slotBn : order.slot}
          </Text>
          {order.lotCode ? (
            <Text style={styles.qcSub}>
              {lang === 'bn' ? 'লট কোড:' : 'Lot Code:'} {order.lotCode}
            </Text>
          ) : null}
          <View style={styles.divider} />
          <Text style={styles.stepTextMuted}>
            {lang === 'bn'
              ? 'কোনো কৃষক এই পণ্যটি তালিকাভুক্ত করলে আপনাকে সাথে সাথে জানানো হবে এবং সরাসরি চাহিদা পাঠাতে পারবেন।'
              : 'As soon as a farmer lists this produce, you will be notified automatically to send the request.'}
          </Text>
        </View>

        {matchingHarvests.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.matchAlertHeader}>
              <Sparkles color={BUYER_COLORS.navy} size={16} strokeWidth={2.3} />
              <Text style={styles.qcTitle}>
                {lang === 'bn'
                  ? 'কৃষক পাওয়া গেছে! এখনই অর্ডার পাঠান'
                  : 'Farmer Available! Send Request Now'}
              </Text>
            </View>
            {matchingHarvests.map((h) => {
              const estTotal = order.kg * h.pricePerKg + 500;
              return (
                <View key={h.id} style={styles.offerMatchCard}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.driverTitle}>
                      {lang === 'bn'
                        ? h.farmerNameBn || h.farmerName
                        : h.farmerName}
                    </Text>
                    <Text style={styles.driverSub}>
                      {lang === 'bn' ? h.cropBn : h.crop} •{' '}
                      {formatCurrency(h.pricePerKg)}/{oT.kgUnit} •{' '}
                      {lang === 'bn' ? 'মোট' : 'Total'}:{' '}
                      {formatCurrency(estTotal)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.sendOfferBtn}
                    disabled={assigningId === h.id}
                    onPress={async () => {
                      setAssigningId(h.id);
                      try {
                        await onAssignFarmerOffer(order.id, h);
                      } finally {
                        setAssigningId(null);
                      }
                    }}
                  >
                    <Text style={styles.sendOfferBtnText}>
                      {assigningId === h.id
                        ? '...'
                        : lang === 'bn'
                          ? 'চাহিদা পাঠান'
                          : 'Send Request'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : null}
      </>
    );
  }

  if (isPreparing) {
    return (
      <>
        <View style={styles.etaCard}>
          <View style={styles.etaTopRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.etaLabel}>
                {lang === 'bn' ? 'অর্ডারের অবস্থা' : 'Order Status'}
              </Text>
              <Text style={styles.statusHeroTitle}>
                {lang === 'bn'
                  ? 'কৃষক পণ্য প্রস্তুত করছেন'
                  : 'Farmer Preparing Order'}
              </Text>
            </View>
            <View style={styles.etaTimeBadge}>
              <Package color={BUYER_COLORS.white} size={16} />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.qcTitle}>
            {lang === 'bn' ? order.titleBn : order.title} •{' '}
            {formatNumber(order.kg)} {oT.kgUnit}
          </Text>
          <Text style={styles.qcSub}>
            {lang === 'bn' ? order.farmerNameBn : order.farmerName} •{' '}
            {formatCurrency(order.total)}
          </Text>
          <Text style={styles.qcSub}>
            {lang === 'bn' ? order.slotBn : order.slot}
          </Text>

          <View style={styles.divider} />

          <View style={styles.stepsList}>
            <View style={styles.stepRow}>
              <Check color={BUYER_COLORS.navy} size={17} strokeWidth={2.4} />
              <Text style={styles.stepText}>
                {lang === 'bn'
                  ? '১. কৃষকের কাছে অর্ডার পাঠানো হয়েছে'
                  : '1. Order request sent to farmer'}
              </Text>
            </View>
            <View style={styles.stepRow}>
              <Clock color={BUYER_COLORS.navy} size={17} strokeWidth={2.2} />
              <Text style={styles.stepText}>
                {lang === 'bn'
                  ? `২. কৃষক ক্রেট ও QR (${order.lotCode || '#'}) প্রস্তুত করছেন`
                  : `2. Farmer preparing crates & QR (${order.lotCode || '#'})`}
              </Text>
            </View>
            <View style={styles.stepRow}>
              <Truck color={BUYER_COLORS.textMuted} size={17} strokeWidth={2.1} />
              <Text style={styles.stepTextMuted}>
                {lang === 'bn'
                  ? '৩. চালক সংগ্রহ করলে লাইভ ম্যাপ ও ট্র্যাকিং চালু হবে'
                  : '3. Live map & tracking starts once rider picks up'}
              </Text>
            </View>
          </View>
        </View>
      </>
    );
  }

  const progress = order.stage === 'delivered' ? 0.9 : isOnTheWay ? 0.65 : 0.3;
  const etaTarget = new Date(mountNowMs + (order.etaMins || 18) * 60000);
  const etaClockLabel = etaTarget.toLocaleTimeString(
    lang === 'bn' ? 'bn-BD' : 'en-US',
    { hour: 'numeric', minute: '2-digit' }
  );

  return (
    <>
      {/* Mapbox-powered Route Map Card (only shown during active transit) */}
      <RouteMapCard
        lang={lang}
        badgeLabel={oT.routeMapLabel}
        originLabel={lang === 'bn' ? order.farmerNameBn : order.farmerName}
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
            <Text style={styles.etaTimeText}>{etaClockLabel}</Text>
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
  onVerifyQr: () => Promise<void>;
  onSubmitReview: (payload: {
    orderId: string;
    targetRole: UserRole;
    targetName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onConfirmPay: () => void;
};

export function BuyerReceiveView({
  lang,
  order,
  onVerifyQr,
  onSubmitReview,
  onConfirmPay,
}: ReceiveViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const [spoiledKg, setSpoiledKg] = useState(0);
  const [qrGateError, setQrGateError] = useState(false);

  const goodKg = Math.max(0, order.kg - spoiledKg);
  const unitPrice = order.kg > 0 ? Math.round(order.total / order.kg) : 0;
  const creditAmount = spoiledKg * unitPrice;

  return (
    <>
      {/* Valid QR Lot Verification */}
      <QrVerifyBox
        lang={lang}
        orderId={order.id}
        crop={lang === 'bn' ? order.titleBn : order.title}
        kg={order.kg}
        lotCode={order.lotCode}
        qrPayload={order.qrPayload}
        isVerified={Boolean(order.buyerQrVerified)}
        verifiedAt={order.buyerQrVerifiedAt}
        accentColor={BUYER_COLORS.navy}
        softColor={BUYER_COLORS.surfaceTint}
        borderColor={BUYER_COLORS.border}
        title={oT.qrBannerTitle}
        subtitle={
          order.riderQrVerified
            ? lang === 'bn'
              ? 'চালক কর্তৃক পিকআপ QR যাচাইকৃত • এখন গ্রহণের QR যাচাই করুন'
              : 'Rider pickup QR verified • Scan/verify lot QR on arrival'
            : oT.qrBannerSub
        }
        showQrPreview
        onVerifySuccess={async () => {
          setQrGateError(false);
          await onVerifyQr();
        }}
      />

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

      {qrGateError && !order.buyerQrVerified ? (
        <View style={styles.qrWarnBanner}>
          <Text style={styles.qrWarnText}>
            {lang === 'bn'
              ? 'পেমেন্ট ছাড়ার আগে উপরে লটের QR কোড যাচাই করুন।'
              : 'Please verify the delivery lot QR code above before releasing payment.'}
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.primaryBtn}
        onPress={() => {
          if (!order.buyerQrVerified) {
            setQrGateError(true);
            return;
          }
          setQrGateError(false);
          onConfirmPay();
        }}
      >
        <Text style={styles.primaryBtnText}>{oT.confirmPayBtn}</Text>
      </TouchableOpacity>

      <RatingReviewCard
        lang={lang}
        title={
          lang === 'bn'
            ? 'কৃষকের পণ্যের মান মূল্যায়ন করুন'
            : 'Rate Farmer Produce Quality'
        }
        subtitle={lang === 'bn' ? order.farmerNameBn : order.farmerName}
        accentColor={BUYER_COLORS.navy}
        softColor={BUYER_COLORS.surfaceTint}
        borderColor={BUYER_COLORS.border}
        onSubmit={(rating, comment) =>
          onSubmitReview({
            orderId: order.id,
            targetRole: 'farmer',
            targetName: order.farmerName,
            rating,
            comment,
          })
        }
      />

      <RatingReviewCard
        lang={lang}
        title={
          lang === 'bn'
            ? 'ডেলিভারি চালককে মূল্যায়ন করুন'
            : 'Rate Rider Delivery Service'
        }
        subtitle={oT.driverTitle}
        accentColor={BUYER_COLORS.navy}
        softColor={BUYER_COLORS.surfaceTint}
        borderColor={BUYER_COLORS.border}
        onSubmit={(rating, comment) =>
          onSubmitReview({
            orderId: order.id,
            targetRole: 'rider',
            targetName: 'Rider',
            rating,
            comment,
          })
        }
      />
    </>
  );
}

type SupplierViewProps = {
  lang: Language;
  farmer: FarmerMatch;
  reviews: OrderReview[];
  onSubmitReview: (rating: number, comment: string) => Promise<void>;
};

export function BuyerSupplierView({
  lang,
  farmer,
  reviews,
  onSubmitReview,
}: SupplierViewProps) {
  const oT = BUYER_TRANSLATIONS[lang].orders;
  const [favorite, setFavorite] = useState(true);

  return (
    <>
      {/* Farmer Header Card */}
      <View style={styles.card}>
        <View style={styles.supplierTop}>
          <Image
            source={
              farmer.photoUrl
                ? { uri: farmer.photoUrl }
                : PRODUCT_IMAGES.tomato
            }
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
      <RatingReviewCard
        lang={lang}
        title={oT.ratePrompt}
        subtitle={oT.rateHint}
        accentColor={BUYER_COLORS.navy}
        softColor={BUYER_COLORS.surfaceTint}
        borderColor={BUYER_COLORS.border}
        reviews={reviews}
        onSubmit={onSubmitReview}
      />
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
  qrWarnBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  qrWarnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  statusHeroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_COLORS.white,
    letterSpacing: -0.3,
  },
  matchAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  offerMatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  sendOfferBtn: {
    backgroundColor: BUYER_COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  sendOfferBtnText: {
    color: BUYER_COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
});
