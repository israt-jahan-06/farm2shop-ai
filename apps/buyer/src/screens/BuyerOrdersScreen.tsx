import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Calendar,
  ChevronRight,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react-native';
import {
  AiMatchMapCard,
  BUYER_COLORS,
  BUYER_DELIVERY_SLOTS,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  BuyerDeliveryStatus,
  BuyerOrder,
  BuyerOrderFlow,
  FarmerMatch,
  formatCurrency,
  formatNumber,
  HarvestListing,
  Language,
  ProductId,
} from '@krishi/shared';
import { BuyerHeader } from '../components/BuyerHeader';
import {
  BuyerReceiveView,
  BuyerSupplierView,
  BuyerTrackView,
} from './BuyerFulfillmentViews';

type BuyerOrdersScreenProps = {
  lang: Language;
  orders: BuyerOrder[];
  harvests: HarvestListing[];
  flow: BuyerOrderFlow;
  selectedOrderId: string;
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onMicPress: () => void;
  onChangeFlow: (flow: BuyerOrderFlow, orderId?: string) => void;
  onSpeak: (text: string) => void;
  onConfirmNewOrder: (payload: {
    title: string;
    titleBn: string;
    kg: number;
    total: number;
    slot: string;
    slotBn: string;
    farmerName: string;
    farmerNameBn: string;
    productId: ProductId;
  }) => void;
  onMarkDelivered: (orderId: string) => void;
};

export function BuyerOrdersScreen({
  lang,
  orders,
  harvests,
  flow,
  selectedOrderId,
  isSpeaking,
  onChangeLang,
  onMicPress,
  onChangeFlow,
  onSpeak,
  onConfirmNewOrder,
  onMarkDelivered,
}: BuyerOrdersScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BuyerDeliveryStatus>('active');
  const [tomatoKg, setTomatoKg] = useState(80);
  const [potatoKg, setPotatoKg] = useState(120);
  const [extraOnion, setExtraOnion] = useState(false);
  const [slotIndex, setSlotIndex] = useState(0);
  const [grade, setGrade] = useState<'A' | 'B'>('A');
  const [multiFarmer, setMultiFarmer] = useState(true);
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [matchSort, setMatchSort] = useState<'best' | 'price' | 'nearest'>('best');
  const [selectedSupplier, setSelectedSupplier] = useState<FarmerMatch | null>(null);

  const oT = BUYER_TRANSLATIONS[lang].orders;
  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0];
  const activeCount = orders.filter((o) => o.status === 'active').length;

  const totalRequestedKg = tomatoKg + potatoKg + (extraOnion ? 50 : 0);
  const maxBudget = tomatoKg * 45 + potatoKg * 32.5 + (extraOnion ? 50 * 55 : 0);
  const cropSubtotal = tomatoKg * 40 + potatoKg * 30 + (extraOnion ? 50 * 52 : 0);
  const deliveryAndService = 500;
  const matchGrandTotal = cropSubtotal + deliveryAndService;

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = o.status === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return matchesStatus;
    const title = (lang === 'bn' ? o.titleBn : o.title).toLowerCase();
    return (
      matchesStatus &&
      (title.includes(query) || o.code.toLowerCase().includes(query))
    );
  });

  const liveFarmerMatches: FarmerMatch[] = harvests.map((h, idx) => ({
    id: h.id,
    name: h.farmerName || 'Farmer',
    nameBn: h.farmerNameBn || 'কৃষক',
    rating: 4.8,
    deliveries: 10 + idx * 3,
    distanceKm: Number((6.5 + idx * 2.1).toFixed(1)),
    crop: h.crop,
    cropBn: h.cropBn,
    kg: h.kg,
    pricePerKg: h.pricePerKg,
    selected: idx === 0,
  }));

  const sortedMatches = [...liveFarmerMatches].sort((a, c) => {
    if (matchSort === 'price') return a.pricePerKg - c.pricePerKg;
    if (matchSort === 'nearest') return a.distanceKm - c.distanceKm;
    return c.rating - a.rating;
  });

  const pageTitle =
    flow === 'request'
      ? oT.requestTitle
      : flow === 'match'
        ? oT.matchTitle
        : flow === 'track'
          ? oT.trackTitle
          : flow === 'receive'
            ? oT.receiveTitle
            : flow === 'supplier'
              ? oT.supplierTitle
              : oT.title;

  const pageSub =
    flow === 'request'
      ? oT.requestSub
      : flow === 'match'
        ? oT.matchSub
        : flow === 'track'
          ? oT.trackSub(activeOrder?.code ?? '#2401')
          : flow === 'receive'
            ? oT.receiveSub(activeOrder?.code ?? '#2401')
            : flow === 'supplier'
              ? oT.supplierSub
              : oT.subtitle;

  const handleBack = () => {
    if (flow === 'match') {
      onChangeFlow('request');
    } else if (flow === 'supplier') {
      onChangeFlow('match');
    } else if (flow === 'receive') {
      onChangeFlow('track', activeOrder?.id);
    } else {
      onChangeFlow('list');
    }
  };

  const currentSlot = BUYER_DELIVERY_SLOTS[slotIndex];

  return (
    <View style={styles.screen}>
      <BuyerHeader
        showBack={flow !== 'list'}
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={handleBack}
        onMicPress={onMicPress}
        onSpeakPress={() => onSpeak(pageTitle)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <Text style={styles.pageTitle}>{pageTitle}</Text>
          <Text style={styles.pageSub}>{pageSub}</Text>
        </View>

        {/* Seller 04: Orders */}
        {flow === 'list' && (
          <>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Search color={BUYER_COLORS.textMuted} size={17} strokeWidth={2.2} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={oT.searchPlaceholder}
                  placeholderTextColor={BUYER_COLORS.textMuted}
                  style={styles.searchInput}
                />
              </View>
              <TouchableOpacity
                style={styles.filterIconBtn}
                onPress={() =>
                  setStatusFilter((prev) =>
                    prev === 'active'
                      ? 'completed'
                      : prev === 'completed'
                        ? 'cancelled'
                        : 'active'
                  )
                }
              >
                <SlidersHorizontal
                  color={BUYER_COLORS.navy}
                  size={17}
                  strokeWidth={2.2}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.pillRow}>
              {(
                [
                  { id: 'active', label: oT.tabActive(activeCount) },
                  { id: 'completed', label: oT.tabCompleted },
                  { id: 'cancelled', label: oT.tabCancelled },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setStatusFilter(tab.id)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {filteredOrders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{oT.emptyOrders}</Text>
              </View>
            ) : (
              filteredOrders.map((order) => {
                const stageLabel =
                  order.stage === 'on_the_way'
                    ? oT.statusOnWay
                    : order.stage === 'preparing'
                      ? oT.statusPreparing
                      : order.stage === 'scheduled'
                        ? oT.statusScheduled
                        : order.stage === 'delivered'
                          ? oT.statusDelivered
                          : oT.statusCancelled;

                const StageIcon =
                  order.stage === 'on_the_way'
                    ? Truck
                    : order.stage === 'preparing'
                      ? Package
                      : Calendar;

                return (
                  <TouchableOpacity
                    key={order.id}
                    activeOpacity={0.85}
                    style={styles.orderCard}
                    onPress={() =>
                      onChangeFlow(
                        order.status === 'completed' ? 'receive' : 'track',
                        order.id
                      )
                    }
                  >
                    <View style={styles.orderIconBox}>
                      <StageIcon
                        color={BUYER_COLORS.navy}
                        size={20}
                        strokeWidth={2.2}
                      />
                    </View>
                    <View style={styles.orderBody}>
                      <Text style={styles.orderStatusTag}>
                        {order.code} • {stageLabel}
                      </Text>
                      <Text style={styles.orderTitle}>
                        {lang === 'bn' ? order.titleBn : order.title} •{' '}
                        {formatNumber(order.kg)} {oT.kgUnit}
                      </Text>
                      <Text style={styles.orderMeta}>
                        {lang === 'bn' ? order.slotBn : order.slot}
                      </Text>
                    </View>
                    <Text style={styles.orderPrice}>
                      {formatCurrency(order.total)}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.primaryBtn}
              onPress={() => onChangeFlow('request')}
            >
              <Text style={styles.primaryBtnText}>{oT.newRequestBtn}</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Seller 02: Create request */}
        {flow === 'request' && (
          <>
            <View style={styles.card}>
              <View style={styles.stepperRow}>
                <View style={styles.cropTextCol}>
                  <Text style={styles.cropName}>
                    {lang === 'bn' ? 'টমেটো' : 'Tomato'}
                  </Text>
                  <Text style={styles.cropSub}>{oT.tomatoSub}</Text>
                </View>
                <View style={styles.stepperControls}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => setTomatoKg((v) => Math.max(10, v - 10))}
                  >
                    <Minus color={BUYER_COLORS.navy} size={16} strokeWidth={2.5} />
                  </TouchableOpacity>
                  <Text style={styles.stepVal}>{formatNumber(tomatoKg)}</Text>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => setTomatoKg((v) => v + 10)}
                  >
                    <Plus color={BUYER_COLORS.navy} size={16} strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.stepperRow}>
                <View style={styles.cropTextCol}>
                  <Text style={styles.cropName}>
                    {lang === 'bn' ? 'আলু' : 'Potato'}
                  </Text>
                  <Text style={styles.cropSub}>{oT.potatoSub}</Text>
                </View>
                <View style={styles.stepperControls}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => setPotatoKg((v) => Math.max(10, v - 10))}
                  >
                    <Minus color={BUYER_COLORS.navy} size={16} strokeWidth={2.5} />
                  </TouchableOpacity>
                  <Text style={styles.stepVal}>{formatNumber(potatoKg)}</Text>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => setPotatoKg((v) => v + 10)}
                  >
                    <Plus color={BUYER_COLORS.navy} size={16} strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.78}
                style={styles.addCropLink}
                onPress={() => setExtraOnion((v) => !v)}
              >
                <Text style={styles.addCropText}>
                  {extraOnion ? oT.extraAdded : oT.addAnotherCrop}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.82}
              style={styles.slotCard}
              onPress={() =>
                setSlotIndex((prev) => (prev + 1) % BUYER_DELIVERY_SLOTS.length)
              }
            >
              <Calendar color={BUYER_COLORS.navy} size={19} strokeWidth={2.2} />
              <View style={styles.slotBody}>
                <Text style={styles.slotTitle}>
                  {lang === 'bn' ? currentSlot.bn : currentSlot.en}
                </Text>
                <Text style={styles.slotSub}>{oT.deliveryPlace}</Text>
              </View>
              <ChevronRight color={BUYER_COLORS.textMuted} size={18} />
            </TouchableOpacity>

            <View style={styles.card}>
              <View style={styles.gradeRow}>
                <Text style={styles.gradeLabel}>{oT.qualityLabel}</Text>
                <View style={styles.gradePills}>
                  {(['A', 'B'] as const).map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[
                        styles.gradePill,
                        grade === g && styles.gradePillActive,
                      ]}
                      onPress={() => setGrade(g)}
                    >
                      <Text
                        style={[
                          styles.gradePillText,
                          grade === g && styles.gradePillTextActive,
                        ]}
                      >
                        {g === 'A' ? oT.gradeA : oT.gradeB}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.budgetBox}>
                <Text style={styles.budgetLabel}>{oT.maxBudget}</Text>
                <Text style={styles.budgetVal}>
                  {formatCurrency(Math.round(maxBudget))}
                </Text>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>{oT.multiFarmer}</Text>
                <Switch
                  value={multiFarmer}
                  onValueChange={setMultiFarmer}
                  trackColor={{ false: '#CBD5E1', true: BUYER_COLORS.navy }}
                  thumbColor={BUYER_COLORS.white}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>{oT.repeatWeekly}</Text>
                <Switch
                  value={repeatWeekly}
                  onValueChange={setRepeatWeekly}
                  trackColor={{ false: '#CBD5E1', true: BUYER_COLORS.navy }}
                  thumbColor={BUYER_COLORS.white}
                />
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.primaryBtn}
              onPress={() => onChangeFlow('match')}
            >
              <Text style={styles.primaryBtnText}>{oT.findFarmersBtn}</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Seller 03: AI supplier mix */}
        {flow === 'match' && (
          <>
            <View style={styles.pillRow}>
              {(
                [
                  { id: 'best', label: oT.bestMatch },
                  { id: 'price', label: oT.lowPrice },
                  { id: 'nearest', label: oT.nearest },
                ] as const
              ).map((tab) => {
                const active = matchSort === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setMatchSort(tab.id)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.matchBanner}>
              <View style={styles.matchTitleRow}>
                <Sparkles color={BUYER_COLORS.navy} size={15} strokeWidth={2.3} />
                <Text style={styles.matchBannerText}>
                  {oT.matchBanner(sortedMatches.length, totalRequestedKg)}
                </Text>
              </View>
              <Text style={styles.matchBannerSub}>{oT.matchBannerSub}</Text>
            </View>

            <AiMatchMapCard lang={lang} farmers={sortedMatches} />

            {sortedMatches.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {lang === 'bn'
                    ? 'এখনো কোনো কৃষকের ফসল তালিকাভুক্ত হয়নি — সরাসরি চাহিদা পাঠান।'
                    : 'No farmer harvests listed yet — you can still submit your order request.'}
                </Text>
              </View>
            ) : (
              sortedMatches.map((farmer) => (
                <TouchableOpacity
                  key={farmer.id}
                  activeOpacity={0.84}
                  style={styles.farmerCard}
                  onPress={() => {
                    setSelectedSupplier(farmer);
                    onChangeFlow('supplier');
                  }}
                >
                  <View style={styles.farmerTop}>
                    <View style={styles.farmerInfo}>
                      <Text style={styles.farmerName}>
                        {lang === 'bn' ? farmer.nameBn : farmer.name}
                      </Text>
                      <Text style={styles.farmerMeta}>
                        {lang === 'bn' ? farmer.cropBn : farmer.crop}{' '}
                        {formatNumber(farmer.kg)} {oT.kgUnit} •{' '}
                        {formatCurrency(farmer.pricePerKg)}
                      </Text>
                    </View>

                    <View style={styles.changeChip}>
                      <Text style={styles.changeChipText}>{oT.changeBtn}</Text>
                    </View>
                  </View>

                  <View style={styles.farmerStats}>
                    <View style={styles.ratingRow}>
                      <Star
                        color={BUYER_COLORS.navy}
                        fill={BUYER_COLORS.navy}
                        size={12}
                      />
                      <Text style={styles.ratingText}>
                        {farmer.rating} • {oT.kmAway(farmer.distanceKm)} •{' '}
                        {oT.gradeA}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}

            <View style={styles.summaryBox}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>{oT.subtotal}</Text>
                <Text style={styles.summaryVal}>
                  {formatCurrency(cropSubtotal)}
                </Text>
              </View>
              <Text style={styles.deliveryBreakdown}>{oT.deliveryBreakdown}</Text>
              <View style={styles.divider} />
              <View style={styles.summaryLine}>
                <Text style={styles.totalLabel}>{oT.totalLabel}</Text>
                <Text style={styles.totalVal}>
                  {formatCurrency(matchGrandTotal)}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.primaryBtn}
              onPress={() => {
                const leadFarmer = sortedMatches[0];
                const titleParts: string[] = [];
                const titlePartsBn: string[] = [];
                if (tomatoKg > 0) {
                  titleParts.push('Tomato');
                  titlePartsBn.push('টমেটো');
                }
                if (potatoKg > 0) {
                  titleParts.push('Potato');
                  titlePartsBn.push('আলু');
                }
                if (extraOnion) {
                  titleParts.push('Onion');
                  titlePartsBn.push('পেঁয়াজ');
                }
                onConfirmNewOrder({
                  title: titleParts.join(' & ') || 'Fresh Produce',
                  titleBn: titlePartsBn.join(' ও ') || 'তাজা সবজি',
                  kg: totalRequestedKg,
                  total: matchGrandTotal,
                  slot: currentSlot.en,
                  slotBn: currentSlot.bn,
                  farmerName: leadFarmer?.name || 'Matched Farmer',
                  farmerNameBn: leadFarmer?.nameBn || 'নির্বাচিত কৃষক',
                  productId: tomatoKg >= potatoKg ? 'tomato' : 'potato',
                });
                onSpeak(oT.confirmedToast);
              }}
            >
              <Text style={styles.primaryBtnText}>
                {oT.confirmOrderBtn(formatCurrency(matchGrandTotal))}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Seller 05: Live delivery */}
        {flow === 'track' && activeOrder && (
          <BuyerTrackView
            lang={lang}
            order={activeOrder}
            onChangeFlow={onChangeFlow}
          />
        )}

        {/* Receive & Check Quality */}
        {flow === 'receive' && activeOrder && (
          <BuyerReceiveView
            lang={lang}
            order={activeOrder}
            onConfirmPay={() => {
              onMarkDelivered(activeOrder.id);
              onSpeak(oT.paidToast);
            }}
          />
        )}

        {/* Supplier Profile */}
        {flow === 'supplier' && selectedSupplier && (
          <BuyerSupplierView
            lang={lang}
            farmer={selectedSupplier}
            onSubmitReview={() => {
              onSpeak(oT.reviewSavedToast);
              onChangeFlow('match');
            }}
          />
        )}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: BUYER_COLORS.navy,
  },
  filterIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: BUYER_COLORS.surface,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  filterPillTextActive: {
    color: BUYER_COLORS.white,
  },
  emptyCard: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.textMuted,
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  orderIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBody: {
    flex: 1,
    gap: 3,
  },
  orderStatusTag: {
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_COLORS.textMuted,
  },
  orderPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  orderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  orderMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  card: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cropTextCol: {
    flex: 1,
  },
  cropName: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  cropSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 1,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  divider: {
    height: 1,
    backgroundColor: BUYER_COLORS.border,
  },
  addCropLink: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  addCropText: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  slotBody: { flex: 1 },
  slotTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  slotSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 1,
  },
  gradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gradeLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  gradePills: {
    flexDirection: 'row',
    gap: 8,
  },
  gradePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: BUYER_COLORS.surfaceTint,
  },
  gradePillActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  gradePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  gradePillTextActive: {
    color: BUYER_COLORS.white,
  },
  budgetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
  },
  budgetLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  budgetVal: {
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
    flex: 1,
  },
  matchBanner: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 16,
    padding: 13,
    gap: 3,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  matchTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  matchBannerText: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  matchBannerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
  },
  farmerCard: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    padding: 15,
    gap: 8,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  farmerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  farmerInfo: { flex: 1 },
  farmerName: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  farmerMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
    marginTop: 2,
  },
  changeChip: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  changeChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  farmerStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.textMuted,
  },
  summaryBox: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 18,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  deliveryBreakdown: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  totalVal: {
    fontSize: 19,
    fontWeight: '900',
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
