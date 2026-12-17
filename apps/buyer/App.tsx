import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Headphones } from 'lucide-react-native';
import {
  AnimatedPressableScale,
  AnimatedScreenTransition,
  assignFarmerOfferToOrder,
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  BuyerOrder,
  BuyerOrderFlow,
  BuyerTab,
  createBuyerOrder,
  fetchBuyerOrders,
  fetchHarvests,
  fetchReviews,
  FloatingAiButton,
  HarvestListing,
  HelplineFaqModal,
  Language,
  markBuyerOrderDelivered,
  OrderReview,
  ProductId,
  speakText,
  startListening,
  stopListening,
  stopSpeaking,
  submitReview,
  subscribeToTableChanges,
  useRoleAuth,
  UserRole,
  verifyBuyerOrderQr,
} from '@krishi/shared';
import { BuyerBottomNav } from './src/components/BuyerBottomNav';
import { BuyerAuthScreen } from './src/screens/BuyerAuthScreen';
import { BuyerHomeScreen } from './src/screens/BuyerHomeScreen';
import { BuyerInsightsScreen } from './src/screens/BuyerInsightsScreen';
import { BuyerOrdersScreen } from './src/screens/BuyerOrdersScreen';
import { BuyerStoreScreen } from './src/screens/BuyerStoreScreen';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const auth = useRoleAuth('buyer', lang);
  const [buyerTab, setBuyerTab] = useState<BuyerTab>('home');
  const [buyerOrderFlow, setBuyerOrderFlow] = useState<BuyerOrderFlow>('list');
  const [buyerOrders, setBuyerOrders] = useState<BuyerOrder[]>([]);
  const [harvests, setHarvests] = useState<HarvestListing[]>([]);
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [dismissedAlertKey, setDismissedAlertKey] = useState('');
  const [listening, setListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [caption, setCaption] = useState<string>(BUYER_TRANSLATIONS.bn.ai.greeting);

  const b = BUYER_TRANSLATIONS[lang];
  const activeOrderCount = buyerOrders.filter((o) => o.status === 'active').length;

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      return;
    }

    let active = true;
    const loadOrders = () => {
      fetchBuyerOrders()
        .then((rows) => {
          if (!active) return;
          setBuyerOrders(rows);
          if (rows.length > 0) {
            setSelectedOrderId((prev) => prev || rows[0].id);
          }
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    const loadHarvests = () => {
      fetchHarvests('buyer')
        .then((rows) => {
          if (active) setHarvests(rows);
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    const loadReviews = () => {
      fetchReviews('buyer')
        .then((rows) => {
          if (active) setReviews(rows);
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    loadOrders();
    loadHarvests();
    loadReviews();
    const unsubOrders = subscribeToTableChanges('buyer_orders', loadOrders, 'buyer');
    const unsubHarvests = subscribeToTableChanges(
      'harvests',
      loadHarvests,
      'buyer'
    );
    const unsubReviews = subscribeToTableChanges('reviews', loadReviews, 'buyer');

    return () => {
      active = false;
      unsubOrders();
      unsubHarvests();
      unsubReviews();
      stopListening();
      stopSpeaking();
    };
  }, [auth.status]);

  const stopSpeech = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const speak = (text: string, speechLang: Language = lang) => {
    setCaption(text);
    speakText(text, speechLang, {
      onStart: () => setIsSpeaking(true),
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleToggleSpeak = (text: string) => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    speak(text);
  };

  const handleChangeLang = (nextLang: Language) => {
    if (nextLang === lang) return;
    stopSpeech();
    setLang(nextLang);
    setCaption(BUYER_TRANSLATIONS[nextLang].ai.greeting);
  };

  const handleOrdersFlow = (flow: BuyerOrderFlow, orderId?: string) => {
    if (orderId) {
      setSelectedOrderId(orderId);
    }
    setBuyerTab('orders');
    setBuyerOrderFlow(flow);
  };

  const handleConfirmNewOrder = (payload: {
    title: string;
    titleBn: string;
    kg: number;
    total: number;
    slot: string;
    slotBn: string;
    farmerName: string;
    farmerNameBn: string;
    productId: ProductId;
  }) => {
    const newOrder: BuyerOrder = {
      id: `b-${Date.now()}`,
      code: `#${2401 + buyerOrders.length}`,
      title: payload.title,
      titleBn: payload.titleBn,
      kg: payload.kg,
      total: payload.total,
      slot: payload.slot,
      slotBn: payload.slotBn,
      status: 'active',
      stage: 'preparing',
      farmerName: payload.farmerName,
      farmerNameBn: payload.farmerNameBn,
      etaMins: 35,
      productId: payload.productId,
    };
    setBuyerOrders((prev) => [newOrder, ...prev]);
    setSelectedOrderId(newOrder.id);
    setBuyerOrderFlow('list');
    void createBuyerOrder(newOrder, auth.profile?.shopName || undefined);
  };

  const handleVerifyOrderQr = async (orderId: string) => {
    const verifiedAt = await verifyBuyerOrderQr(orderId);
    setBuyerOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, buyerQrVerified: true, buyerQrVerifiedAt: verifiedAt }
          : o
      )
    );
  };

  const handleSubmitReview = async (payload: {
    orderId: string;
    targetRole: UserRole;
    targetName: string;
    rating: number;
    comment: string;
  }) => {
    const reviewerName =
      auth.profile?.shopName ||
      auth.profile?.fullName ||
      auth.user?.email?.split('@')[0] ||
      'Buyer';
    const created = await submitReview('buyer', {
      orderId: payload.orderId,
      reviewerRole: 'buyer',
      reviewerName,
      targetRole: payload.targetRole,
      targetName: payload.targetName,
      rating: payload.rating,
      comment: payload.comment,
    });
    setReviews((prev) => [created, ...prev]);
  };

  const handleAssignFarmerOffer = async (
    orderId: string,
    harvest: HarvestListing
  ) => {
    const targetOrder = buyerOrders.find((o) => o.id === orderId);
    if (!targetOrder) return;
    const total = targetOrder.kg * harvest.pricePerKg + 500;
    const fName = harvest.farmerName || 'Farmer';
    const fNameBn = harvest.farmerNameBn || fName;
    setBuyerOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              farmerName: fName,
              farmerNameBn: fNameBn,
              total,
              stage: 'preparing',
            }
          : o
      )
    );
    await assignFarmerOfferToOrder({
      orderId,
      farmerName: fName,
      farmerNameBn: fNameBn,
      total,
    });
    speak(
      lang === 'bn'
        ? `${fNameBn}-এর কাছে অর্ডার পাঠানো হয়েছে।`
        : `Order request sent to ${fName}.`
    );
  };

  const handleMarkDelivered = (orderId: string) => {
    setBuyerOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, status: 'completed', stage: 'delivered', etaMins: 0 }
          : o
      )
    );
    setBuyerOrderFlow('list');
    void markBuyerOrderDelivered(orderId);
  };

  const handleVoicePress = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }

    stopSpeech();
    setListening(true);

    startListening(lang, {
      onInterim: (transcript) => setCaption(transcript),
      onResult: (transcript) => {
        setListening(false);
        setCaption(transcript);
        const reply =
          lang === 'bn'
            ? `আপনি বলেছেন: "${transcript}"। ${b.voiceDemo}`
            : `You said: "${transcript}". ${b.voiceDemo}`;
        speak(reply);
      },
      onError: (msg) => {
        setListening(false);
        setCaption(msg);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  if (auth.status === 'loading') {
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={BUYER_COLORS.navy} />
            <Text style={styles.loadingText}>
              {lang === 'bn' ? 'সেশন যাচাই হচ্ছে...' : 'Checking session...'}
            </Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (auth.status !== 'authenticated') {
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
          <StatusBar barStyle="dark-content" />
          <BuyerAuthScreen
            lang={lang}
            isConfigured={auth.isConfigured}
            submitting={auth.submitting}
            authError={auth.error}
            authNotice={auth.notice}
            onChangeLang={handleChangeLang}
            onSignIn={auth.signIn}
            onSignUp={auth.signUp}
            onClearFeedback={auth.clearFeedback}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const totalSpend = buyerOrders.reduce((sum, o) => sum + o.total, 0);
  const completedOrdersCount = buyerOrders.filter(
    (o) => o.status === 'completed'
  ).length;
  const onTimeRate =
    buyerOrders.length > 0
      ? Math.round((completedOrdersCount / buyerOrders.length) * 100)
      : 0;

  const awaitingMatch = (() => {
    for (const order of buyerOrders) {
      const isAwaiting =
        order.status === 'active' &&
        (order.total <= 0 || order.farmerName === 'Awaiting farmer offer');
      if (!isAwaiting) continue;
      const titleLower = order.title.toLowerCase();
      const titleBnLower = order.titleBn.toLowerCase();
      const matchedHarvest = harvests.find((h) => {
        const cropEn = h.crop.toLowerCase();
        const cropBn = h.cropBn.toLowerCase();
        return (
          titleLower.includes(cropEn) ||
          titleBnLower.includes(cropBn) ||
          h.productId === order.productId
        );
      });
      if (matchedHarvest) {
        return {
          order,
          harvest: matchedHarvest,
          key: `${order.id}:${matchedHarvest.id}`,
        };
      }
    }
    return null;
  })();

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >

      {awaitingMatch && awaitingMatch.key !== dismissedAlertKey ? (
        <View style={styles.matchAlertBar}>
          <View style={styles.matchAlertTextCol}>
            <Text style={styles.matchAlertTitle}>
              {lang === 'bn'
                ? `কৃষক পাওয়া গেছে! (${awaitingMatch.order.code})`
                : `Farmer Available! (${awaitingMatch.order.code})`}
            </Text>
            <Text style={styles.matchAlertSub}>
              {lang === 'bn'
                ? `${awaitingMatch.harvest.farmerNameBn || awaitingMatch.harvest.farmerName} • ${awaitingMatch.harvest.cropBn} ৳${awaitingMatch.harvest.pricePerKg}/কেজি`
                : `${awaitingMatch.harvest.farmerName} • ${awaitingMatch.harvest.crop} ৳${awaitingMatch.harvest.pricePerKg}/kg`}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.matchAlertBtn}
            onPress={() => {
              setDismissedAlertKey(awaitingMatch.key);
              handleOrdersFlow('track', awaitingMatch.order.id);
            }}
          >
            <Text style={styles.matchAlertBtnText}>
              {lang === 'bn' ? 'চাহিদা পাঠান' : 'Send Request'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.content}>
        <AnimatedScreenTransition transitionKey={`${buyerTab}-${buyerOrderFlow}`}>
        {buyerTab === 'home' && (
          <BuyerHomeScreen
            lang={lang}
            orders={buyerOrders}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onSpeak={handleToggleSpeak}
            onGoToOrdersFlow={handleOrdersFlow}
            onSelectTab={setBuyerTab}
          />
        )}

        {buyerTab === 'orders' && (
          <BuyerOrdersScreen
            lang={lang}
            orders={buyerOrders}
            harvests={harvests}
            reviews={reviews}
            flow={buyerOrderFlow}
            selectedOrderId={selectedOrderId}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onChangeFlow={handleOrdersFlow}
            onSpeak={handleToggleSpeak}
            onConfirmNewOrder={handleConfirmNewOrder}
            onVerifyOrderQr={handleVerifyOrderQr}
            onAssignFarmerOffer={handleAssignFarmerOffer}
            onSubmitReview={handleSubmitReview}
            onMarkDelivered={handleMarkDelivered}
          />
        )}

        {buyerTab === 'insights' && (
          <BuyerInsightsScreen
            lang={lang}
            orders={buyerOrders}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onSpeak={handleToggleSpeak}
          />
        )}

        {buyerTab === 'store' && (
          <BuyerStoreScreen
            lang={lang}
            profile={auth.profile}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onSpeak={handleToggleSpeak}
            onSignOut={() => {
              stopSpeech();
              setBuyerOrders([]);
              setHarvests([]);
              void auth.signOut();
            }}
          />
        )}
        </AnimatedScreenTransition>

        <AnimatedPressableScale
          style={styles.helpFab}
          onPress={() => setHelpOpen(true)}
          accessibilityLabel={lang === 'bn' ? 'হেল্পলাইন ও প্রশ্ন' : 'Helpline & FAQ'}
        >
          <Headphones color={BUYER_COLORS.navy} size={18} strokeWidth={2.3} />
        </AnimatedPressableScale>

        <FloatingAiButton
          lang={lang}
          role="buyer"
          listening={listening}
          isSpeaking={isSpeaking}
          caption={caption}
          onAction1={() => handleOrdersFlow('request')}
          onAction2={() => handleOrdersFlow('track', buyerOrders[0]?.id)}
          onAction3={() => {
            setBuyerTab('insights');
            speak(b.insights.reportSpeech(totalSpend, onTimeRate));
          }}
          onOpenGreet={(greeting) => speak(greeting)}
        />
      </View>

      <BuyerBottomNav
        activeTab={buyerTab}
        lang={lang}
        activeOrderCount={activeOrderCount}
        onSelectTab={(tab) => {
          if (tab === 'orders') {
            setBuyerOrderFlow('list');
          }
          setBuyerTab(tab);
        }}
      />

      <HelplineFaqModal
        visible={helpOpen}
        role="buyer"
        lang={lang}
        userName={auth.profile?.fullName}
        onClose={() => setHelpOpen(false)}
        onSpeak={(text) => handleToggleSpeak(text)}
      />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUYER_COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  matchAlertBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  matchAlertTextCol: {
    flex: 1,
    gap: 2,
  },
  matchAlertTitle: {
    color: '#F8FAFC',
    fontSize: 12.5,
    fontWeight: '800',
  },
  matchAlertSub: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '600',
  },
  matchAlertBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  matchAlertBtnText: {
    color: '#052E16',
    fontSize: 12,
    fontWeight: '800',
  },
  helpFab: {
    position: 'absolute',
    left: 16,
    bottom: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 5,
  },
});
