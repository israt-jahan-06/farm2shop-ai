import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRight,
  CheckCircle2,
  LogOut,
  Package,
  Plus,
  Volume2,
} from 'lucide-react-native';
import {
  AnimatedCardEntrance,
  AnimatedPressableScale,
  cardShadow,
  COLORS,
  getOrderDisplay,
  heroShadow,
  Language,
  LanguageToggle,
  Order,
  PRODUCT_IMAGES,
  Screen,
  TRANSLATIONS,
} from '@krishi/shared';
import {
  FARMER_COLORS,
  FARMER_COPY,
  formatFarmerCurrency,
  formatFarmerNumber,
  ListedHarvest,
  OrdersSubTab,
} from '../farmerContent';

type HomeScreenProps = {
  lang: Language;
  farmerName: string;
  orders: Order[];
  orderPrepared: boolean;
  handoverDone: boolean;
  listedHarvests: ListedHarvest[];
  onChangeLang: (lang: Language) => void;
  onSpeakText: (text: string) => void;
  onSignOut: () => void;
  onOpenAddHarvest: () => void;
  onOpenOrders: (tab: OrdersSubTab) => void;
  onNavigate: (screen: Screen) => void;
};

export function HomeScreen({
  lang,
  farmerName,
  orders,
  orderPrepared,
  handoverDone,
  listedHarvests,
  onChangeLang,
  onSpeakText,
  onSignOut,
  onOpenAddHarvest,
  onOpenOrders,
  onNavigate,
}: HomeScreenProps) {
  const t = TRANSLATIONS[lang];
  const hCopy = FARMER_COPY[lang].home;

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const firstPending = pendingOrders[0] ?? null;
  const firstAccepted = orders.find((o) => o.status === 'accepted') ?? null;
  const acceptedTotalPayout = orders
    .filter((o) => o.status === 'accepted')
    .reduce((sum, o) => sum + o.payout, 0);
  const latestHarvest = listedHarvests[0];

  const pendingDisplay = firstPending ? getOrderDisplay(firstPending, lang) : null;
  const taskOrder = firstAccepted ?? firstPending;
  const taskDisplay = taskOrder ? getOrderDisplay(taskOrder, lang) : null;

  const nextTaskTitle = handoverDone
    ? hCopy.nextTaskDoneTitle
    : orderPrepared
      ? hCopy.nextTaskPreparedTitle
      : taskDisplay
        ? `${taskDisplay.crop} • ${formatFarmerNumber(taskOrder!.kg, lang)} ${t.orders.kgUnit}`
        : lang === 'bn'
          ? 'এখনো কোনো কাজ নেই'
          : 'No active tasks yet';

  const nextTaskSub = handoverDone
    ? hCopy.nextTaskDoneSub
    : orderPrepared
      ? hCopy.nextTaskPreparedSub
      : taskDisplay
        ? `${taskDisplay.time} • ${taskDisplay.shop}`
        : lang === 'bn'
          ? 'নতুন অর্ডার এলে এখানে দেখাবে'
          : 'Incoming shop orders will appear here';

  const nextTaskTargetTab: OrdersSubTab = firstAccepted
    ? orderPrepared
      ? 'handover'
      : 'prepare'
    : 'new';

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Greeting Header */}
      <View style={styles.topRow}>
        <View style={styles.greetingCol}>
          <Text style={styles.welcomeText}>{hCopy.welcome}</Text>
          <Text style={styles.farmerName} numberOfLines={1}>
            {farmerName || hCopy.defaultFarmerName}
          </Text>
        </View>

        <View style={styles.topRightActions}>
          <LanguageToggle lang={lang} onChangeLang={onChangeLang} />
          <TouchableOpacity
            accessibilityLabel={lang === 'bn' ? 'সাইন আউট' : 'Sign out'}
            activeOpacity={0.8}
            style={styles.signOutBtn}
            onPress={onSignOut}
          >
            <LogOut color={COLORS.primaryDark} size={17} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      </View>

      {firstPending && pendingDisplay ? (
        /* Live Pending Order Card */
        <AnimatedCardEntrance index={0}>
          <AnimatedPressableScale
            style={styles.goldCard}
            onPress={() => onOpenOrders('new')}
          >
          <View style={styles.goldTopRow}>
            <View style={styles.goldBadge}>
              <Text style={styles.goldBadgeText}>
                {hCopy.newOrderBadge(pendingOrders.length)}
              </Text>
            </View>

            <TouchableOpacity
              accessibilityLabel={t.listen}
              activeOpacity={0.8}
              style={styles.goldSpeakerBtn}
              onPress={() =>
                onSpeakText(
                  t.orders.itemSpeech(
                    pendingDisplay.crop,
                    formatFarmerNumber(firstPending.kg, lang),
                    pendingDisplay.shop,
                    firstPending.payout,
                    pendingDisplay.time
                  )
                )
              }
            >
              <Volume2 color={COLORS.text} size={18} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          <View style={styles.goldMiddleRow}>
            <View style={styles.goldTextCol}>
              <Text style={styles.goldCropLabel}>{pendingDisplay.crop}</Text>
              <Text style={styles.goldWeight}>
                {formatFarmerNumber(firstPending.kg, lang)} {t.orders.kgUnit}
              </Text>
            </View>

            <Image
              source={PRODUCT_IMAGES[firstPending.productId]}
              style={styles.goldCrateImg}
              resizeMode="cover"
            />
          </View>

          <View style={styles.goldBottomRow}>
            <View style={styles.goldBottomTextCol}>
              <Text style={styles.goldPickup}>
                {pendingDisplay.time} • {pendingDisplay.shop}
              </Text>
              <Text style={styles.goldViewDetails}>{hCopy.viewDetails}</Text>
            </View>
            <ArrowRight color={COLORS.text} size={20} strokeWidth={2.3} />
          </View>
          </AnimatedPressableScale>
        </AnimatedCardEntrance>
      ) : (
        /* No Pending New Order: Sell Harvest + Live Earnings Bento */
        <AnimatedCardEntrance index={0}>
          <View style={styles.bentoRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.sellCard}
              onPress={onOpenAddHarvest}
            >
              <Plus color={COLORS.white} size={26} strokeWidth={2.4} />
              <View style={styles.bentoBottom}>
                <Text style={styles.sellTitle}>{hCopy.sellCropTitle}</Text>
                <Text style={styles.sellSub}>{hCopy.sellCropSub}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.moneyCard}
              onPress={() => onNavigate('money')}
            >
              <Package color={COLORS.primaryDark} size={24} strokeWidth={2.1} />
              <View style={styles.bentoBottom}>
                <Text style={styles.moneyAmount}>
                  {formatFarmerCurrency(acceptedTotalPayout, lang)}
                </Text>
                <Text style={styles.moneyLabel}>{hCopy.savedMoneyLabel}</Text>
              </View>
            </TouchableOpacity>
          </View>
        </AnimatedCardEntrance>
      )}

      {latestHarvest ? (
        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.harvestChip}
          onPress={onOpenAddHarvest}
        >
          <CheckCircle2 color={COLORS.primary} size={17} strokeWidth={2.3} />
          <Text style={styles.harvestChipText}>
            {hCopy.harvestAddedChip(
              formatFarmerNumber(latestHarvest.kg, lang),
              lang === 'bn' ? latestHarvest.cropBn : latestHarvest.crop
            )}
          </Text>
        </TouchableOpacity>
      ) : null}

      {/* Next Task Section */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>{hCopy.nextTaskHeading}</Text>

        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.taskCard}
          onPress={() => onOpenOrders(nextTaskTargetTab)}
        >
          <Image
            source={PRODUCT_IMAGES[taskOrder?.productId ?? 'tomato']}
            style={styles.taskImg}
            resizeMode="cover"
          />

          <View style={styles.taskTextCol}>
            <Text style={styles.taskTitle}>{nextTaskTitle}</Text>
            <Text style={styles.taskSub}>{nextTaskSub}</Text>
          </View>

          <ArrowRight color={COLORS.textMuted} size={18} strokeWidth={2.2} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingCol: {
    flex: 1,
    gap: 1,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  signOutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  farmerName: {
    fontSize: 27,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.4,
  },

  goldCard: {
    backgroundColor: FARMER_COLORS.goldBg,
    borderRadius: 26,
    padding: 20,
    gap: 16,
    ...cardShadow,
  },
  goldTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goldBadge: {
    backgroundColor: FARMER_COLORS.goldSoft,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  goldBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },
  goldSpeakerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: FARMER_COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goldMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  goldTextCol: {
    flex: 1,
    gap: 2,
  },
  goldCropLabel: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
  },
  goldWeight: {
    fontSize: 34,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.6,
  },
  goldCrateImg: {
    width: 92,
    height: 74,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceWarm,
  },
  goldBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  goldBottomTextCol: {
    flex: 1,
    gap: 2,
  },
  goldPickup: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  goldViewDetails: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.text,
  },

  bentoRow: {
    flexDirection: 'row',
    gap: 14,
  },
  sellCard: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 26,
    padding: 20,
    minHeight: 152,
    justifyContent: 'space-between',
    ...heroShadow,
  },
  sellTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  sellSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D5E5D2',
  },
  moneyCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 20,
    minHeight: 152,
    justifyContent: 'space-between',
    ...cardShadow,
  },
  bentoBottom: {
    gap: 3,
    marginTop: 16,
  },
  moneyAmount: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  moneyLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },

  harvestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  harvestChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
    flex: 1,
  },

  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.text,
  },
  taskCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    ...cardShadow,
  },
  taskImg: {
    width: 72,
    height: 58,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceWarm,
  },
  taskTextCol: {
    flex: 1,
    gap: 3,
  },
  taskTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.text,
  },
  taskSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
