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
  Check,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Truck,
} from 'lucide-react-native';
import {
  AiMatchMapCard,
  BUYER_COLORS,
  BUYER_PRODUCE_CATALOG,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  BuyerDeliveryStatus,
  BuyerOrder,
  BuyerOrderFlow,
  DateTimeSchedulePicker,
  FarmerMatch,
  formatCurrency,
  formatNumber,
  getDefaultScheduleSelection,
  HarvestListing,
  Language,
  OrderReview,
  ProduceCatalogItem,
  ProduceCategory,
  ProductId,
  ScheduleSelection,
  UserRole,
} from '@krishi/shared';
import { BuyerHeader } from '../components/BuyerHeader';
import {
  BuyerReceiveView,
  BuyerSupplierView,
  BuyerTrackView,
} from './BuyerFulfillmentViews';

type RequestLineItem = {
  key: string;
  name: string;
  nameBn: string;
  kg: number;
  productId: ProductId;
};

function toAsciiDigits(text: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return text.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
}

function formatOrderTitle(names: string[], separator: string): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} ${separator} ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} ${separator} ${names[2]}`;
  return `${names[0]}, ${names[1]} +${names.length - 2}`;
}

type BuyerOrdersScreenProps = {
  lang: Language;
  orders: BuyerOrder[];
  harvests: HarvestListing[];
  reviews: OrderReview[];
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
  onVerifyOrderQr: (orderId: string) => Promise<void>;
  onAssignFarmerOffer: (orderId: string, harvest: HarvestListing) => Promise<void>;
  onSubmitReview: (payload: {
    orderId: string;
    targetRole: UserRole;
    targetName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onMarkDelivered: (orderId: string) => void;
};

export function BuyerOrdersScreen({
  lang,
  orders,
  harvests,
  reviews,
  flow,
  selectedOrderId,
  isSpeaking,
  onChangeLang,
  onMicPress,
  onChangeFlow,
  onSpeak,
  onConfirmNewOrder,
  onVerifyOrderQr,
  onAssignFarmerOffer,
  onSubmitReview,
  onMarkDelivered,
}: BuyerOrdersScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BuyerDeliveryStatus>('active');
  const [requestItems, setRequestItems] = useState<RequestLineItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(true);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<'all' | ProduceCategory>('all');
  const [customName, setCustomName] = useState('');
  const [customKgText, setCustomKgText] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ScheduleSelection>(() =>
    getDefaultScheduleSelection(1)
  );
  const [grade, setGrade] = useState<'A' | 'B'>('A');
  const [multiFarmer, setMultiFarmer] = useState(true);
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [matchSort, setMatchSort] = useState<'best' | 'price' | 'nearest'>('best');
  const [selectedSupplier, setSelectedSupplier] = useState<FarmerMatch | null>(null);

  const oT = BUYER_TRANSLATIONS[lang].orders;
  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0];
  const activeCount = orders.filter((o) => o.status === 'active').length;

  const totalRequestedKg = requestItems.reduce((sum, item) => sum + item.kg, 0);

  const handleToggleCatalogItem = (item: ProduceCatalogItem) => {
    setRequestError(null);
    setRequestItems((prev) => {
      const exists = prev.some((entry) => entry.key === item.key);
      if (exists) {
        return prev.filter((entry) => entry.key !== item.key);
      }
      return [
        ...prev,
        {
          key: item.key,
          name: item.name,
          nameBn: item.nameBn,
          kg: item.defaultKg,
          productId: item.productId,
        },
      ];
    });
  };

  const handleAdjustKg = (key: string, delta: number) => {
    setRequestError(null);
    setRequestItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, kg: Math.max(1, item.kg + delta) } : item
      )
    );
  };

  const handleSetKgText = (key: string, raw: string) => {
    const cleaned = toAsciiDigits(raw).replace(/[^0-9]/g, '');
    if (!cleaned) return;
    const parsed = parseInt(cleaned, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const clamped = Math.min(10000, Math.max(1, parsed));
    setRequestError(null);
    setRequestItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, kg: clamped } : item))
    );
  };

  const handleRemoveItem = (key: string) => {
    setRequestItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleAddCustomProduct = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    const kgParsed = parseInt(toAsciiDigits(customKgText).replace(/[^0-9]/g, ''), 10);
    const kg = Number.isFinite(kgParsed) && kgParsed > 0 ? Math.min(10000, kgParsed) : 10;

    setRequestError(null);
    setRequestItems((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        name: trimmed,
        nameBn: trimmed,
        kg,
        productId: 'tomato',
      },
    ]);
    setCustomName('');
    setCustomKgText('');
  };

  const filteredCatalog = BUYER_PRODUCE_CATALOG.filter((item) => {
    const matchesCat =
      catalogCategory === 'all' || item.category === catalogCategory;
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return matchesCat;
    return (
      matchesCat &&
      (item.name.toLowerCase().includes(q) || item.nameBn.toLowerCase().includes(q))
    );
  });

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

  const liveFarmerMatches: FarmerMatch[] = harvests.map((h, idx) => {
    const fName = h.farmerName || 'Farmer';
    const farmerReviews = reviews.filter(
      (r) =>
        r.targetRole === 'farmer' &&
        r.targetName.toLowerCase() === fName.toLowerCase()
    );
    const avgRating =
      farmerReviews.length > 0
        ? Number(
            (
              farmerReviews.reduce((sum, r) => sum + r.rating, 0) /
              farmerReviews.length
            ).toFixed(1)
          )
        : 4.8;
    return {
      id: h.id,
      name: fName,
      nameBn: h.farmerNameBn || 'কৃষক',
      rating: avgRating,
      deliveries: 10 + idx * 3,
      distanceKm: Number((6.5 + idx * 2.1).toFixed(1)),
      crop: h.crop,
      cropBn: h.cropBn,
      kg: h.kg,
      pricePerKg: h.pricePerKg,
      selected: idx === 0,
      photoUrl: h.photoUrl,
    };
  });

  const itemMatchesFarmer = (item: RequestLineItem, h: FarmerMatch): boolean => {
    const cropEn = h.crop.toLowerCase();
    const cropBn = h.cropBn.toLowerCase();
    const nEn = item.name.toLowerCase();
    const nBn = item.nameBn.toLowerCase();
    return (
      cropEn.includes(nEn) ||
      nEn.includes(cropEn) ||
      cropBn.includes(nBn) ||
      nBn.includes(cropBn)
    );
  };

  const candidateOffers =
    requestItems.length > 0
      ? liveFarmerMatches.filter((f) =>
          requestItems.some((item) => itemMatchesFarmer(item, f))
        )
      : liveFarmerMatches;

  const sortedMatches = [...candidateOffers].sort((a, c) => {
    if (matchSort === 'price') return a.pricePerKg - c.pricePerKg;
    if (matchSort === 'nearest') return a.distanceKm - c.distanceKm;
    return c.rating - a.rating;
  });

  const pricedLines = requestItems.map((item) => {
    const matchedOffer =
      sortedMatches.find((farmer) => itemMatchesFarmer(item, farmer)) ?? null;
    const offeredRate = matchedOffer ? matchedOffer.pricePerKg : null;
    const lineTotal = offeredRate !== null ? item.kg * offeredRate : null;
    return {
      item,
      matchedOffer,
      offeredRate,
      lineTotal,
    };
  });

  const hasMatchedOffers = pricedLines.some((l) => l.offeredRate !== null);
  const cropSubtotal = pricedLines.reduce((sum, l) => sum + (l.lineTotal ?? 0), 0);
  const deliveryAndService = hasMatchedOffers ? 500 : 0;
  const matchGrandTotal = cropSubtotal + deliveryAndService;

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
                    <Text
                      style={
                        order.total > 0 ? styles.orderPrice : styles.pendingPriceText
                      }
                    >
                      {order.total > 0
                        ? formatCurrency(order.total)
                        : oT.pendingPriceTag}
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
              {requestItems.length === 0 ? (
                <View style={styles.emptyRequestBox}>
                  <Text style={styles.emptyRequestTitle}>{oT.emptyRequestTitle}</Text>
                  <Text style={styles.emptyRequestSub}>{oT.emptyRequestSub}</Text>
                </View>
              ) : (
                requestItems.map((item, idx) => (
                  <React.Fragment key={item.key}>
                    {idx > 0 && <View style={styles.divider} />}
                    <View style={styles.stepperRow}>
                      <View style={styles.cropTextCol}>
                        <Text style={styles.cropName}>
                          {lang === 'bn' ? item.nameBn : item.name}
                        </Text>
                        <Text style={styles.cropSub}>
                          {formatNumber(item.kg)} {oT.kgUnit}
                        </Text>
                      </View>
                      <View style={styles.stepperControls}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => handleAdjustKg(item.key, -5)}
                        >
                          <Minus color={BUYER_COLORS.navy} size={15} strokeWidth={2.5} />
                        </TouchableOpacity>
                        <TextInput
                          style={styles.stepInput}
                          value={String(item.kg)}
                          onChangeText={(txt) => handleSetKgText(item.key, txt)}
                          keyboardType="number-pad"
                          selectTextOnFocus
                        />
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => handleAdjustKg(item.key, 5)}
                        >
                          <Plus color={BUYER_COLORS.navy} size={15} strokeWidth={2.5} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => handleRemoveItem(item.key)}
                        >
                          <Trash2 color="#DC2626" size={15} strokeWidth={2.2} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </React.Fragment>
                ))
              )}

              <TouchableOpacity
                activeOpacity={0.78}
                style={styles.addCropLink}
                onPress={() => setPickerOpen((v) => !v)}
              >
                <Text style={styles.addCropText}>
                  {pickerOpen && requestItems.length > 0
                    ? oT.hideCatalog
                    : oT.addAnotherCrop}
                </Text>
              </TouchableOpacity>
            </View>

            {(pickerOpen || requestItems.length === 0) && (
              <View style={styles.card}>
                <View style={styles.catalogHeaderRow}>
                  <Text style={styles.catalogTitle}>{oT.catalogTitle}</Text>
                  {requestItems.length > 0 && (
                    <View style={styles.selectedCountBadge}>
                      <Text style={styles.selectedCountText}>
                        {formatNumber(requestItems.length)}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.catalogSearchBox}>
                  <Search color={BUYER_COLORS.textMuted} size={15} strokeWidth={2.2} />
                  <TextInput
                    value={catalogQuery}
                    onChangeText={setCatalogQuery}
                    placeholder={oT.catalogSearchPlaceholder}
                    placeholderTextColor={BUYER_COLORS.textMuted}
                    style={styles.catalogSearchInput}
                  />
                </View>

                <View style={styles.categoryRow}>
                  {(
                    [
                      { id: 'all', label: oT.catAll },
                      { id: 'vegetables', label: oT.catVegetables },
                      { id: 'spices', label: oT.catSpices },
                      { id: 'leafy', label: oT.catLeafy },
                    ] as const
                  ).map((cat) => {
                    const active = catalogCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.categoryPill,
                          active && styles.categoryPillActive,
                        ]}
                        onPress={() => setCatalogCategory(cat.id)}
                      >
                        <Text
                          style={[
                            styles.categoryPillText,
                            active && styles.categoryPillTextActive,
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {filteredCatalog.length === 0 ? (
                  <Text style={styles.noCatalogText}>{oT.noCatalogMatch}</Text>
                ) : (
                  <View style={styles.catalogGrid}>
                    {filteredCatalog.map((item) => {
                      const isSelected = requestItems.some(
                        (entry) => entry.key === item.key
                      );
                      return (
                        <TouchableOpacity
                          key={item.key}
                          activeOpacity={0.82}
                          style={[
                            styles.catalogChip,
                            isSelected && styles.catalogChipSelected,
                          ]}
                          onPress={() => handleToggleCatalogItem(item)}
                        >
                          {isSelected ? (
                            <Check color={BUYER_COLORS.white} size={13} strokeWidth={2.6} />
                          ) : (
                            <Plus color={BUYER_COLORS.navy} size={13} strokeWidth={2.5} />
                          )}
                          <Text
                            style={[
                              styles.catalogChipText,
                              isSelected && styles.catalogChipTextSelected,
                            ]}
                          >
                            {lang === 'bn' ? item.nameBn : item.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <View style={styles.divider} />

                <Text style={styles.customTitle}>{oT.customProductTitle}</Text>
                <View style={styles.customRow}>
                  <TextInput
                    value={customName}
                    onChangeText={setCustomName}
                    placeholder={oT.customNamePlaceholder}
                    placeholderTextColor={BUYER_COLORS.textMuted}
                    style={[styles.customInput, styles.customNameInput]}
                  />
                  <TextInput
                    value={customKgText}
                    onChangeText={setCustomKgText}
                    placeholder={oT.customKgPlaceholder}
                    placeholderTextColor={BUYER_COLORS.textMuted}
                    keyboardType="number-pad"
                    style={[styles.customInput, styles.customNumInput]}
                  />
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.customAddBtn,
                      !customName.trim() && styles.customAddBtnDisabled,
                    ]}
                    disabled={!customName.trim()}
                    onPress={handleAddCustomProduct}
                  >
                    <Text style={styles.customAddBtnText}>{oT.addCustomBtn}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <DateTimeSchedulePicker
              lang={lang}
              value={schedule}
              onChange={setSchedule}
              title={lang === 'bn' ? 'ডেলিভারির তারিখ ও সময়' : 'Delivery Date & Time'}
              subtitle={oT.deliveryPlace}
              accentColor={BUYER_COLORS.navy}
              softColor={BUYER_COLORS.surfaceTint}
              borderColor={BUYER_COLORS.border}
            />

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

              <View style={styles.totalAmountBox}>
                <Text style={styles.totalAmountLabel}>{oT.totalAmountLabel}</Text>
                <Text style={styles.totalAmountVal}>
                  {formatNumber(totalRequestedKg)} {oT.kgUnit}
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

            {requestError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{requestError}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.primaryBtn}
              onPress={() => {
                if (requestItems.length === 0 || totalRequestedKg <= 0) {
                  setRequestError(oT.selectAtLeastOneError);
                  return;
                }
                setRequestError(null);
                onChangeFlow('match');
              }}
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
                  {requestItems.length > 0
                    ? oT.noMatchingOffers
                    : lang === 'bn'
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
                        {oT.perKg}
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
              {pricedLines.length > 0 && (
                <>
                  <Text style={styles.requestedSummaryLabel}>
                    {oT.requestedSummaryLabel}
                  </Text>
                  {pricedLines.map(({ item, offeredRate, lineTotal }) => (
                    <View key={item.key} style={styles.offerLineRow}>
                      <Text style={styles.offerLineName}>
                        {lang === 'bn' ? item.nameBn : item.name} •{' '}
                        {formatNumber(item.kg)} {oT.kgUnit}
                      </Text>
                      {offeredRate !== null && lineTotal !== null ? (
                        <Text style={styles.offerLinePrice}>
                          {formatCurrency(offeredRate)}
                          {oT.perKg} = {formatCurrency(lineTotal)}
                        </Text>
                      ) : (
                        <Text style={styles.offerLinePending}>
                          {oT.awaitingOffer}
                        </Text>
                      )}
                    </View>
                  ))}
                  <View style={styles.divider} />
                </>
              )}
              {hasMatchedOffers ? (
                <>
                  <Text style={styles.offerNoteText}>{oT.priceFromOffersNote}</Text>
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
                </>
              ) : (
                <Text style={styles.offerNoteText}>{oT.pricePendingNote}</Text>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.primaryBtn}
              onPress={() => {
                if (requestItems.length === 0 || totalRequestedKg <= 0) {
                  onChangeFlow('request');
                  return;
                }
                const leadFarmer = sortedMatches[0];
                const primaryItem = requestItems.reduce((top, cur) =>
                  cur.kg > top.kg ? cur : top
                );
                const title = formatOrderTitle(
                  requestItems.map((i) => i.name),
                  '&'
                );
                const titleBn = formatOrderTitle(
                  requestItems.map((i) => i.nameBn),
                  'ও'
                );
                onConfirmNewOrder({
                  title: title || 'Fresh Produce',
                  titleBn: titleBn || 'তাজা সবজি',
                  kg: totalRequestedKg,
                  total: hasMatchedOffers ? matchGrandTotal : 0,
                  slot: schedule.en,
                  slotBn: schedule.bn,
                  farmerName: leadFarmer?.name || 'Awaiting farmer offer',
                  farmerNameBn: leadFarmer?.nameBn || 'কৃষকের অফার অপেক্ষমাণ',
                  productId: primaryItem.productId,
                });
                setRequestItems([]);
                setPickerOpen(true);
                setCatalogQuery('');
                setRequestError(null);
                onSpeak(oT.confirmedToast);
              }}
            >
              <Text style={styles.primaryBtnText}>
                {requestItems.length === 0
                  ? oT.selectProductsFirstBtn
                  : hasMatchedOffers
                    ? oT.confirmOrderBtn(formatCurrency(matchGrandTotal))
                    : oT.submitRequestBtn}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Seller 05: Order details & live delivery */}
        {flow === 'track' && activeOrder && (
          <BuyerTrackView
            lang={lang}
            order={activeOrder}
            harvests={harvests}
            onAssignFarmerOffer={onAssignFarmerOffer}
            onChangeFlow={onChangeFlow}
          />
        )}

        {/* Receive & Check Quality */}
        {flow === 'receive' && activeOrder && (
          <BuyerReceiveView
            lang={lang}
            order={activeOrder}
            onVerifyQr={() => onVerifyOrderQr(activeOrder.id)}
            onSubmitReview={onSubmitReview}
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
            reviews={reviews.filter(
              (r) =>
                r.targetRole === 'farmer' &&
                r.targetName.toLowerCase() === selectedSupplier.name.toLowerCase()
            )}
            onSubmitReview={async (rating, comment) => {
              await onSubmitReview({
                orderId: activeOrder?.id || selectedSupplier.id,
                targetRole: 'farmer',
                targetName: selectedSupplier.name,
                rating,
                comment,
              });
              onSpeak(oT.reviewSavedToast);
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
    gap: 8,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepInput: {
    minWidth: 44,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: BUYER_COLORS.surfaceTint,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  emptyRequestBox: {
    paddingVertical: 8,
    gap: 4,
  },
  emptyRequestTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  emptyRequestSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    lineHeight: 17,
  },
  catalogHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catalogTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  selectedCountBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  selectedCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.white,
  },
  catalogSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  catalogSearchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: BUYER_COLORS.navy,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 6,
  },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: BUYER_COLORS.surfaceTint,
  },
  categoryPillActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  categoryPillTextActive: {
    color: BUYER_COLORS.white,
  },
  catalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catalogChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  catalogChipSelected: {
    backgroundColor: BUYER_COLORS.navy,
    borderColor: BUYER_COLORS.navy,
  },
  catalogChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  catalogChipTextSelected: {
    color: BUYER_COLORS.white,
  },
  noCatalogText: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    paddingVertical: 6,
  },
  customTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customInput: {
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  customNameInput: {
    flex: 2.2,
  },
  customNumInput: {
    flex: 0.9,
    textAlign: 'center',
  },
  customAddBtn: {
    backgroundColor: BUYER_COLORS.navy,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customAddBtnDisabled: {
    opacity: 0.45,
  },
  customAddBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.white,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  requestedSummaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
    lineHeight: 17,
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
  pendingPriceText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.textMuted,
  },
  offerLineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  offerLineName: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  offerLinePrice: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  offerLinePending: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  offerNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
    lineHeight: 17,
  },
  totalAmountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
  },
  totalAmountLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  totalAmountVal: {
    fontSize: 19,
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
