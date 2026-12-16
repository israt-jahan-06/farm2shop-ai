import React, { useState } from 'react';
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Truck,
  Volume2,
  X,
  XCircle,
} from 'lucide-react-native';
import {
  cardShadow,
  COLORS,
  DateTimeSchedulePicker,
  generateLotQrData,
  getDefaultScheduleSelection,
  getOrderDisplay,
  Language,
  Order,
  OrderStatus,
  PRODUCT_IMAGES,
  QrCodeSvg,
  RatingReviewCard,
  ScheduleSelection,
  TRANSLATIONS,
} from '@krishi/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import {
  FARMER_COPY,
  FEATURED_DRIVER_PHONE,
  formatFarmerCurrency,
  formatFarmerNumber,
  OrdersSubTab,
} from '../farmerContent';

type OrdersScreenProps = {
  lang: Language;
  activeTab: OrdersSubTab;
  orders: Order[];
  orderPrepared: boolean;
  handoverDone: boolean;
  isSpeaking: boolean;
  onChangeTab: (tab: OrdersSubTab) => void;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
  onMarkPrepared: (order?: Order, schedule?: ScheduleSelection) => void;
  onCompleteHandover: (order: Order) => void;
  onSubmitRiderReview: (order: Order, rating: number, comment: string) => Promise<void>;
  onUpdateOrder: (id: string, status: OrderStatus) => void;
  onGoToMoney: () => void;
};

export function OrdersScreen({
  lang,
  activeTab,
  orders,
  orderPrepared,
  handoverDone,
  isSpeaking,
  onChangeTab,
  onChangeLang,
  onBack,
  onSpeak,
  onMarkPrepared,
  onCompleteHandover,
  onSubmitRiderReview,
  onUpdateOrder,
  onGoToMoney,
}: OrdersScreenProps) {
  const t = TRANSLATIONS[lang].orders;
  const copy = FARMER_COPY[lang];
  const nCopy = copy.newOrder;
  const pCopy = copy.prepare;
  const hCopy = copy.handover;
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const pendingCount = pendingOrders.length;
  const activePending = pendingOrders[0] ?? null;
  const activeAccepted = orders.find((o) => o.status === 'accepted') ?? null;
  const pendingDisplay = activePending ? getOrderDisplay(activePending, lang) : null;
  const acceptedDisplay = activeAccepted ? getOrderDisplay(activeAccepted, lang) : null;
  const [pickupSchedule, setPickupSchedule] = useState<ScheduleSelection>(() =>
    getDefaultScheduleSelection(1)
  );

  const headerConfig = (() => {
    switch (activeTab) {
      case 'new':
        return {
          title: nCopy.title,
          subtitle: nCopy.subtitle,
          speech: nCopy.fullSpeech,
        };
      case 'prepare':
        return {
          title: pCopy.title,
          subtitle: pCopy.subtitle,
          speech: pCopy.speech,
        };
      case 'handover':
        return {
          title: hCopy.title,
          subtitle: hCopy.subtitle,
          speech: hCopy.speech,
        };
      default:
        return {
          title: t.title,
          subtitle: undefined,
          speech:
            pendingCount > 0 ? t.summaryPending(pendingCount) : t.summaryDone,
        };
    }
  })();

  const tabs: { id: OrdersSubTab; label: string }[] = [
    { id: 'new', label: copy.ordersTabs.new },
    { id: 'prepare', label: copy.ordersTabs.prepare },
    { id: 'handover', label: copy.ordersTabs.handover },
    {
      id: 'all',
      label: `${copy.ordersTabs.all} (${formatFarmerNumber(orders.length, lang)})`,
    },
  ];

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={headerConfig.title}
        subtitle={headerConfig.subtitle}
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() => onSpeak(headerConfig.speech)}
      />

      {/* 4-Pill Segmented Bar */}
      <View style={styles.filterWrap}>
        <View style={styles.filterBar}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.82}
                style={[styles.filterTab, active && styles.filterTabActive]}
                onPress={() => onChangeTab(tab.id)}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.listPad}
        showsVerticalScrollIndicator={false}
      >
        {/* 04 • New Order */}
        {activeTab === 'new' &&
          (activePending && pendingDisplay ? (
            <>
              <TouchableOpacity
                activeOpacity={0.84}
                style={styles.audioPillBar}
                onPress={() =>
                  onSpeak(
                    t.itemSpeech(
                      pendingDisplay.crop,
                      formatFarmerNumber(activePending.kg, lang),
                      pendingDisplay.shop,
                      activePending.payout,
                      pendingDisplay.time
                    )
                  )
                }
              >
                <Volume2 color={COLORS.primaryDark} size={20} strokeWidth={2.2} />
                <Text style={styles.audioPillText}>{nCopy.listenOrder}</Text>
              </TouchableOpacity>

              <View style={styles.detailCard}>
                <Image
                  source={PRODUCT_IMAGES[activePending.productId]}
                  style={styles.heroCropImg}
                  resizeMode="cover"
                />

                <View style={styles.newOrderCropRow}>
                  <View style={styles.newOrderCropCol}>
                    <Text style={styles.newOrderCrop}>{pendingDisplay.crop}</Text>
                    <Text style={styles.newOrderWeight}>
                      {formatFarmerNumber(activePending.kg, lang)} {t.kgUnit}
                    </Text>
                  </View>
                  <Text style={styles.newOrderRate}>
                    {formatFarmerCurrency(
                      Math.round(activePending.payout / Math.max(1, activePending.kg)),
                      lang
                    )}
                    /{t.kgUnit}
                  </Text>
                </View>

                <View style={styles.payoutHighlightBar}>
                  <Text style={styles.payoutHighlightLabel}>
                    {nCopy.youWillGet}
                  </Text>
                  <Text style={styles.payoutHighlightValue}>
                    {formatFarmerCurrency(activePending.payout, lang)}
                  </Text>
                </View>

                <View style={styles.infoList}>
                  <View style={styles.infoRow}>
                    <View style={styles.infoIconBox}>
                      <Clock color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
                    </View>
                    <View style={styles.infoTextCol}>
                      <Text style={styles.infoTitle}>{pendingDisplay.time}</Text>
                      <Text style={styles.infoSub}>{nCopy.pickupWhenSub}</Text>
                    </View>
                  </View>

                  <View style={styles.infoRow}>
                    <View style={styles.infoIconBox}>
                      <MapPin color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
                    </View>
                    <View style={styles.infoTextCol}>
                      <Text style={styles.infoTitle}>{pendingDisplay.shop}</Text>
                      <Text style={styles.infoSub}>{nCopy.buyerWhereTitle}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.newOrderActions}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.acceptPrimaryBtn}
                  onPress={() => {
                    onUpdateOrder(activePending.id, 'accepted');
                    onChangeTab('prepare');
                  }}
                >
                  <Check color={COLORS.white} size={20} strokeWidth={2.5} />
                  <Text style={styles.acceptPrimaryText}>{nCopy.acceptBtn}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.84}
                  style={styles.declineSoftBtn}
                  onPress={() => onUpdateOrder(activePending.id, 'rejected')}
                >
                  <Text style={styles.declineSoftText}>{nCopy.declineBtn}</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.warnNote}>{nCopy.reassurance}</Text>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <CheckCircle2 color={COLORS.primary} size={38} strokeWidth={1.8} />
              <Text style={styles.emptyTitle}>
                {lang === 'bn' ? 'নতুন কোনো অর্ডার নেই' : 'No pending orders'}
              </Text>
              <Text style={styles.emptySub}>
                {lang === 'bn'
                  ? 'ক্রেতা অর্ডার দিলে এখানে দেখা যাবে।'
                  : 'New buyer orders will appear here in real time.'}
              </Text>
            </View>
          ))}

        {/* 05 • Prepare for Pickup */}
        {activeTab === 'prepare' &&
          (activeAccepted && acceptedDisplay ? (
            <>
              <TouchableOpacity
                activeOpacity={0.84}
                style={styles.vanBanner}
                onPress={() => onSpeak(pCopy.speech)}
              >
                <View style={styles.vanTextCol}>
                  <Text style={styles.vanLabel}>{pCopy.vanArrivesLabel}</Text>
                  <Text style={styles.vanTime}>{acceptedDisplay.time}</Text>
                </View>
                <View style={styles.vanSpeakerBtn}>
                  <Volume2 color={COLORS.primaryDark} size={20} strokeWidth={2.2} />
                </View>
              </TouchableOpacity>

              <View style={styles.detailCard}>
                <Image
                  source={PRODUCT_IMAGES[activeAccepted.productId]}
                  style={styles.prepareHeroImg}
                  resizeMode="cover"
                />

                <View style={styles.prepareTextCol}>
                  <Text style={styles.prepareTitle}>
                    {acceptedDisplay.crop} • {formatFarmerNumber(activeAccepted.kg, lang)}{' '}
                    {t.kgUnit}
                  </Text>
                  <Text style={styles.prepareSub}>{acceptedDisplay.shop}</Text>
                </View>

                <View style={styles.prepareChecks}>
                  <View style={styles.checkRow}>
                    <Check color={COLORS.primary} size={18} strokeWidth={2.5} />
                    <Text style={styles.checkText}>{pCopy.check1}</Text>
                  </View>
                  <View style={styles.checkRow}>
                    <Package color={COLORS.primary} size={18} strokeWidth={2.2} />
                    <Text style={styles.checkText}>{pCopy.check2}</Text>
                  </View>
                </View>
              </View>

              <DateTimeSchedulePicker
                lang={lang}
                value={pickupSchedule}
                onChange={setPickupSchedule}
                title={
                  lang === 'bn'
                    ? 'পিকআপের তারিখ ও সময় ঠিক করুন'
                    : 'Set Pickup Date & Time'
                }
                accentColor={COLORS.primaryDark}
                softColor={COLORS.surfaceMuted}
                borderColor={COLORS.border}
              />

              <TouchableOpacity
                activeOpacity={0.86}
                style={[
                  styles.handoverBtn,
                  orderPrepared && styles.handoverBtnDone,
                ]}
                onPress={
                  orderPrepared
                    ? () => onChangeTab('handover')
                    : () => onMarkPrepared(activeAccepted, pickupSchedule)
                }
              >
                <Check color={COLORS.white} size={20} strokeWidth={2.5} />
                <Text style={styles.handoverBtnText}>
                  {orderPrepared ? pCopy.readyDoneBtn : pCopy.readyBtn}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.callDriverBtn}
                onPress={() => Linking.openURL(`tel:${FEATURED_DRIVER_PHONE}`)}
              >
                <Phone color={COLORS.primaryDark} size={17} strokeWidth={2.3} />
                <Text style={styles.callDriverText}>{pCopy.callDriverBtn}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Package color={COLORS.primary} size={38} strokeWidth={1.8} />
              <Text style={styles.emptyTitle}>
                {lang === 'bn'
                  ? 'প্রস্তুত করার জন্য কোনো অর্ডার নেই'
                  : 'No accepted orders to prepare'}
              </Text>
              <Text style={styles.emptySub}>
                {lang === 'bn'
                  ? 'প্রথমে একটি নতুন অর্ডার গ্রহণ করুন।'
                  : 'Accept a pending order first.'}
              </Text>
            </View>
          ))}

        {/* 06 • Tracked Handover */}
        {activeTab === 'handover' &&
          (activeAccepted && acceptedDisplay ? (
            (() => {
              const qrData = generateLotQrData({
                orderId: activeAccepted.id,
                crop: activeAccepted.crop,
                kg: activeAccepted.kg,
              });
              const resolvedLotCode = activeAccepted.lotCode || qrData.lotCode;
              const resolvedQrPayload = activeAccepted.qrPayload || qrData.qrPayload;
              const isHandedOver =
                handoverDone || Boolean(activeAccepted.farmerHandedOverAt);

              return (
                <View style={styles.handoverOuterCard}>
                  <View style={styles.driverBanner}>
                    <View style={styles.driverAvatar}>
                      <Truck color={COLORS.primary} size={22} strokeWidth={2.2} />
                    </View>
                    <View style={styles.driverInfo}>
                      <Text style={styles.driverTitle}>{acceptedDisplay.shop}</Text>
                      <Text style={styles.driverSub}>{acceptedDisplay.time}</Text>
                    </View>
                  </View>

                  <View style={styles.qrCard}>
                    <View style={styles.qrLeftCol}>
                      <QrCodeSvg
                        value={resolvedQrPayload}
                        size={122}
                        color={COLORS.text}
                        caption={resolvedLotCode}
                      />
                    </View>

                    <View style={styles.qrRightCol}>
                      <Text style={styles.qrCrateTitle}>{acceptedDisplay.crop}</Text>
                      <Text style={styles.qrWeight}>
                        {formatFarmerNumber(activeAccepted.kg, lang)} {t.kgUnit}
                      </Text>
                      <Text style={styles.qrLot}>{resolvedLotCode}</Text>
                      <Text style={styles.qrNote}>{hCopy.qrNote}</Text>
                    </View>
                  </View>

                  <View style={styles.checkCard}>
                    <View style={styles.checkRow}>
                      <Check color={COLORS.primary} size={17} strokeWidth={2.4} />
                      <Text style={styles.checkText}>{hCopy.check1}</Text>
                    </View>
                    <View style={styles.checkRow}>
                      <Check color={COLORS.primary} size={17} strokeWidth={2.4} />
                      <Text style={styles.checkText}>{hCopy.check2}</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={[
                      styles.handoverBtn,
                      isHandedOver && styles.handoverBtnDone,
                    ]}
                    onPress={() => onCompleteHandover(activeAccepted)}
                  >
                    <Check color={COLORS.white} size={19} strokeWidth={2.5} />
                    <Text style={styles.handoverBtnText}>
                      {isHandedOver ? hCopy.confirmedBtn : hCopy.confirmBtn}
                    </Text>
                  </TouchableOpacity>

                  {isHandedOver ? (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.82}
                        style={styles.viewMoneyBtn}
                        onPress={onGoToMoney}
                      >
                        <Text style={styles.viewMoneyText}>{hCopy.viewMoneyBtn}</Text>
                      </TouchableOpacity>

                      <RatingReviewCard
                        lang={lang}
                        title={
                          lang === 'bn'
                            ? 'চালকের সংগ্রহ অভিজ্ঞতা মূল্যায়ন করুন'
                            : 'Rate Rider Pickup Experience'
                        }
                        subtitle={
                          lang === 'bn'
                            ? 'সময়মতো আসা ও ক্রেট যত্নে নেওয়া সম্পর্কে জানান'
                            : 'Share feedback on pickup timing and crate handling'
                        }
                        accentColor={COLORS.primaryDark}
                        softColor={COLORS.surfaceMuted}
                        borderColor={COLORS.border}
                        onSubmit={(rating, comment) =>
                          onSubmitRiderReview(activeAccepted, rating, comment)
                        }
                      />
                    </>
                  ) : (
                    <Text style={styles.warnNote}>{hCopy.warnNote}</Text>
                  )}
                </View>
              );
            })()
          ) : (
            <View style={styles.emptyCard}>
              <Truck color={COLORS.primary} size={38} strokeWidth={1.8} />
              <Text style={styles.emptyTitle}>
                {lang === 'bn'
                  ? 'হস্তান্তরের জন্য কোনো অর্ডার নেই'
                  : 'No orders ready for handover'}
              </Text>
              <Text style={styles.emptySub}>
                {lang === 'bn'
                  ? 'অর্ডার গ্রহণ করে প্রস্তুত করলে এখানে আসবে।'
                  : 'Accepted orders appear here for handover.'}
              </Text>
            </View>
          ))}

        {/* All Orders List (large crop banners, clean borderless styling) */}
        {activeTab === 'all' &&
          (orders.length === 0 ? (
            <View style={styles.emptyCard}>
              <CheckCircle2
                color={COLORS.primary}
                size={38}
                strokeWidth={1.8}
              />
              <Text style={styles.emptyTitle}>{t.emptyOtherTitle}</Text>
              <Text style={styles.emptySub}>{t.emptyOtherSub}</Text>
            </View>
          ) : (
            orders.map((order, index) => {
              const isAccepted = order.status === 'accepted';
              const localized = getOrderDisplay(order, lang);
              const kgText = formatFarmerNumber(order.kg, lang);

              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderBannerWrap}>
                    <Image
                      source={PRODUCT_IMAGES[order.productId]}
                      style={styles.orderBannerImg}
                      resizeMode="cover"
                    />
                    <View style={styles.orderNumBadge}>
                      <Text style={styles.orderNumText}>
                        {formatFarmerNumber(index + 1, lang)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.orderTop}>
                    <View style={styles.orderInfoCol}>
                      <Text style={styles.cropTitle}>
                        {localized.crop} • {kgText} {t.kgUnit}
                      </Text>
                      <Text style={styles.metaText}>
                        {localized.time} • {localized.shop}
                      </Text>
                    </View>

                    <TouchableOpacity
                      accessibilityLabel={`${TRANSLATIONS[lang].listen}: ${localized.crop}`}
                      activeOpacity={0.75}
                      style={styles.miniSpeaker}
                      onPress={() =>
                        onSpeak(
                          t.itemSpeech(
                            localized.crop,
                            kgText,
                            localized.shop,
                            order.payout,
                            localized.time
                          )
                        )
                      }
                    >
                      <Volume2
                        color={COLORS.primary}
                        size={18}
                        strokeWidth={2.2}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.payoutRow}>
                    <Text style={styles.payoutLabel}>{t.totalPayout}</Text>
                    <Text style={styles.payoutText}>
                      {formatFarmerCurrency(order.payout, lang)}
                    </Text>
                  </View>

                  {order.status === 'pending' ? (
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        style={styles.skipBtn}
                        onPress={() => onUpdateOrder(order.id, 'rejected')}
                      >
                        <X color={COLORS.danger} size={19} strokeWidth={2.4} />
                        <Text style={styles.skipBtnText}>{t.skip}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.82}
                        style={styles.acceptBtn}
                        onPress={() => onUpdateOrder(order.id, 'accepted')}
                      >
                        <Check
                          color={COLORS.white}
                          size={19}
                          strokeWidth={2.5}
                        />
                        <Text style={styles.acceptBtnText}>
                          {t.acceptOrder}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.handledRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        style={[
                          styles.statusBanner,
                          isAccepted
                            ? styles.statusAccepted
                            : styles.statusRejected,
                        ]}
                        onPress={() => {
                          if (isAccepted) {
                            onChangeTab('handover');
                          }
                        }}
                      >
                        {isAccepted ? (
                          <CheckCircle2
                            color={COLORS.primary}
                            size={17}
                            strokeWidth={2.3}
                          />
                        ) : (
                          <XCircle
                            color={COLORS.danger}
                            size={17}
                            strokeWidth={2.3}
                          />
                        )}
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color: isAccepted ? COLORS.primary : COLORS.danger,
                            },
                          ]}
                        >
                          {isAccepted
                            ? t.confirmedAt(localized.time)
                            : t.skipped}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.75}
                        style={styles.undoBtn}
                        onPress={() => onUpdateOrder(order.id, 'pending')}
                      >
                        <RotateCcw
                          color={COLORS.textSecondary}
                          size={14}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.undoText}>{t.undo}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  filterWrap: {
    paddingHorizontal: 18,
    marginBottom: 14,
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: COLORS.surface,
    ...cardShadow,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  filterTextActive: {
    color: COLORS.text,
    fontWeight: '800',
  },
  listPad: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 14,
  },

  audioPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  audioPillText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },

  detailCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 16,
    gap: 16,
    ...cardShadow,
  },
  heroCropImg: {
    width: '100%',
    height: 176,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceWarm,
  },
  newOrderCropRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 2,
  },
  newOrderCropCol: {
    flex: 1,
    gap: 2,
  },
  newOrderCrop: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  newOrderWeight: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  newOrderRate: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textMuted,
    paddingBottom: 4,
  },
  payoutHighlightBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  payoutHighlightLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  payoutHighlightValue: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  infoList: {
    gap: 14,
    paddingHorizontal: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextCol: {
    flex: 1,
    gap: 1,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  infoSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  newOrderActions: {
    flexDirection: 'row',
    gap: 12,
  },
  acceptPrimaryBtn: {
    flex: 1.5,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  acceptPrimaryText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '900',
  },
  declineSoftBtn: {
    flex: 1,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineSoftText: {
    color: COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  statusNoticeCard: {
    backgroundColor: COLORS.primaryTint,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  statusNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusNoticeText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
    flex: 1,
  },
  declinedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    gap: 8,
    alignItems: 'center',
    ...cardShadow,
  },
  declinedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  declinedSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  undoOutlineBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  undoOutlineText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },

  vanBanner: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vanTextCol: {
    gap: 2,
  },
  vanLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  vanTime: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.text,
  },
  vanSpeakerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prepareHeroImg: {
    width: '100%',
    height: 164,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceWarm,
  },
  prepareTextCol: {
    gap: 3,
    paddingHorizontal: 2,
  },
  prepareTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.text,
  },
  prepareSub: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  prepareChecks: {
    gap: 12,
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    padding: 14,
  },
  driverCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    ...cardShadow,
  },
  driverAvatarLarge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverCardCol: {
    flex: 1,
    gap: 2,
  },
  driverName: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.text,
  },
  driverMeta: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  driverCallHint: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  callDriverBtn: {
    backgroundColor: COLORS.surface,
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...cardShadow,
  },
  callDriverText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },

  handoverOuterCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 16,
    gap: 14,
    ...cardShadow,
  },
  driverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 18,
    padding: 12,
  },
  driverAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverInfo: { flex: 1 },
  driverTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  driverSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  qrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.bg,
    borderRadius: 20,
    padding: 14,
  },
  qrLeftCol: {
    alignItems: 'center',
    gap: 4,
  },
  qrBox: {
    backgroundColor: COLORS.white,
    padding: 10,
    borderRadius: 14,
  },
  qrCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  qrRightCol: {
    flex: 1,
    gap: 3,
  },
  qrCrateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  qrWeight: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primary,
  },
  qrLot: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  qrNote: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  checkCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  checkText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  handoverBtn: {
    backgroundColor: COLORS.primaryDark,
    height: 52,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  handoverBtnDone: {
    backgroundColor: COLORS.primaryMid,
  },
  handoverBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
  },
  viewMoneyBtn: {
    backgroundColor: COLORS.primarySoft,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewMoneyText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '800',
  },
  warnNote: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },

  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    ...cardShadow,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  emptySub: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 16,
    gap: 14,
    ...cardShadow,
  },
  orderBannerWrap: {
    width: '100%',
    height: 156,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceWarm,
    overflow: 'hidden',
    position: 'relative',
  },
  orderBannerImg: {
    width: '100%',
    height: '100%',
  },
  orderNumBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderNumText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 2,
  },
  orderInfoCol: {
    flex: 1,
    gap: 3,
  },
  cropTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  miniSpeaker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  payoutLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  payoutText: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: -0.4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  skipBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  skipBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.danger,
  },
  acceptBtn: {
    flex: 1.6,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.primaryMid,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  acceptBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  handledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusBanner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  statusAccepted: {
    backgroundColor: COLORS.primarySoft,
  },
  statusRejected: {
    backgroundColor: COLORS.dangerSoft,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceMuted,
  },
  undoText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
