import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  ChevronRight,
  FileText,
  RefreshCw,
  Sprout,
  Truck,
} from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  BuyerOrder,
  BuyerOrderFlow,
  BuyerTab,
  formatCurrency,
  formatNumber,
  Language,
} from '@krishi/shared';
import { BuyerHeader } from '../components/BuyerHeader';

type BuyerHomeScreenProps = {
  lang: Language;
  orders: BuyerOrder[];
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onMicPress: () => void;
  onSpeak: (text: string) => void;
  onGoToOrdersFlow: (flow: BuyerOrderFlow, orderId?: string) => void;
  onSelectTab: (tab: BuyerTab) => void;
};

export function BuyerHomeScreen({
  lang,
  orders,
  isSpeaking,
  onChangeLang,
  onMicPress,
  onSpeak,
  onGoToOrdersFlow,
  onSelectTab,
}: BuyerHomeScreenProps) {
  const b = BUYER_TRANSLATIONS[lang];
  const h = b.home;
  const activeOrders = orders.filter((o) => o.status === 'active');
  const nextOrder = activeOrders[0] ?? orders[0];
  const totalSpend = orders.reduce((sum, o) => sum + o.total, 0);

  return (
    <View style={styles.screen}>
      <BuyerHeader
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onMicPress={onMicPress}
        onSpeakPress={() => onSpeak(h.guideSpeech)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.pageTitle}>{h.title}</Text>
          <Text style={styles.pageSub}>{h.subtitle}</Text>
        </View>

        {/* 2 Light-Secondary (#DFE9FB) KPI Cards */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{h.todaySpend}</Text>
            <Text style={styles.kpiValue}>
              {formatCurrency(totalSpend)}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.kpiCard}
            onPress={() => onGoToOrdersFlow('list')}
          >
            <Text style={styles.kpiLabel}>{h.activeOrders}</Text>
            <Text style={styles.kpiValue}>
              0{formatNumber(activeOrders.length)}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 3 Quick Action Cards matching Screenshot 01 */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.actionTile}
            onPress={() => onGoToOrdersFlow('request')}
          >
            <View style={styles.actionIconBox}>
              <RefreshCw color={BUYER_COLORS.navy} size={18} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              {h.actionBuyAgain}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.actionTile}
            onPress={() => onGoToOrdersFlow('match')}
          >
            <View style={styles.actionIconBox}>
              <Sprout color={BUYER_COLORS.navy} size={19} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              {h.actionFarmers}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.actionTile}
            onPress={() => onSelectTab('insights')}
          >
            <View style={styles.actionIconBox}>
              <FileText color={BUYER_COLORS.navy} size={18} strokeWidth={2.2} />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              {h.actionInvoices}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Today at your store card */}
        <Text style={styles.sectionTitle}>{h.todayAtStore}</Text>

        {nextOrder ? (
          <TouchableOpacity
            activeOpacity={0.84}
            style={styles.storeDeliveryCard}
            onPress={() => onGoToOrdersFlow('track', nextOrder.id)}
          >
            <View style={styles.truckBadge}>
              <Truck color={BUYER_COLORS.navy} size={22} strokeWidth={2.2} />
            </View>

            <View style={styles.deliveryBody}>
              <Text style={styles.deliveryTitle}>
                {lang === 'bn' ? nextOrder.titleBn : nextOrder.title} •{' '}
                {formatNumber(nextOrder.kg)} {b.orders.kgUnit}
              </Text>
              <Text style={styles.deliverySub}>
                {lang === 'bn' ? nextOrder.slotBn : nextOrder.slot}
              </Text>
              <Text style={styles.deliveryFarmers}>
                {lang === 'bn' ? nextOrder.farmerNameBn : nextOrder.farmerName} •{' '}
                {formatCurrency(nextOrder.total)}
              </Text>
            </View>

            <ChevronRight color={BUYER_COLORS.navy} size={18} strokeWidth={2.3} />
          </TouchableOpacity>
        ) : (
          <View style={styles.storeDeliveryCard}>
            <View style={styles.truckBadge}>
              <Truck color={BUYER_COLORS.navy} size={22} strokeWidth={2.2} />
            </View>
            <View style={styles.deliveryBody}>
              <Text style={styles.deliveryTitle}>
                {lang === 'bn' ? 'এখনো কোনো অর্ডার নেই' : 'No orders yet'}
              </Text>
              <Text style={styles.deliverySub}>
                {lang === 'bn'
                  ? 'নতুন চাহিদা তৈরি করে অর্ডার শুরু করুন।'
                  : 'Create a new request to start sourcing.'}
              </Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.primaryCta}
          onPress={() => onGoToOrdersFlow('request')}
        >
          <Text style={styles.primaryCtaText}>{h.newRequestCta}</Text>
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
    gap: 16,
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
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 20,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.textSecondary,
  },
  kpiValue: {
    fontSize: 26,
    fontWeight: '900',
    color: BUYER_COLORS.navy,
    letterSpacing: -0.4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    marginTop: 2,
  },
  storeDeliveryCard: {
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
  truckBadge: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryBody: {
    flex: 1,
    gap: 2,
  },
  deliveryTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  deliverySub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  deliveryFarmers: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    marginTop: 2,
  },
  primaryCta: {
    backgroundColor: BUYER_COLORS.navy,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...buyerCardShadow,
  },
  primaryCtaText: {
    color: BUYER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
