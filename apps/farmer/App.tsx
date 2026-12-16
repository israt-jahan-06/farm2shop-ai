import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  COLORS,
  completeFarmerHandover,
  createHarvestListing,
  FARM_PRODUCTS,
  fetchFarmerOrders,
  fetchHarvests,
  fetchReviews,
  HarvestListing,
  Language,
  Order,
  OrderReview,
  OrderStatus,
  ScheduleSelection,
  Screen,
  speakText,
  stopListening,
  stopSpeaking,
  submitReview,
  subscribeToTableChanges,
  SUPPORT_PHONE,
  TRANSLATIONS,
  updateFarmerOrderStatus,
  updateOrderSchedule,
  useRoleAuth,
} from '@krishi/shared';
import {
  describeAction,
  planFarmerAgentActions,
} from './src/agent/farmerAgentPlanner';
import {
  AgentTurn,
  ExecutedActionRecord,
  FarmerAgentAction,
  MoneyTab,
} from './src/agent/types';
import { useVoiceCapture } from './src/agent/useVoiceCapture';
import { BottomNav } from './src/components/BottomNav';
import { VoiceAgentModal } from './src/components/VoiceAgentModal';
import {
  FARMER_COPY,
  FarmerView,
  FEATURED_DRIVER_PHONE,
  formatFarmerNumber,
  ListedHarvest,
  OrdersSubTab,
} from './src/farmerContent';
import { AddHarvestScreen } from './src/screens/AddHarvestScreen';
import { HelpScreen } from './src/screens/HelpScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MoneyScreen } from './src/screens/MoneyScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { VoiceRegistrationScreen } from './src/screens/VoiceRegistrationScreen';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const auth = useRoleAuth('farmer', lang);

  const [view, setView] = useState<Exclude<FarmerView, 'register'>>('home');
  const [ordersTab, setOrdersTab] = useState<OrdersSubTab>('new');
  const [moneyTab, setMoneyTab] = useState<MoneyTab>('order');
  const [showDamagePhoto, setShowDamagePhoto] = useState(false);
  const [disputeSubmitted, setDisputeSubmitted] = useState(false);
  const [listedHarvests, setListedHarvests] = useState<ListedHarvest[]>([]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [orderPrepared, setOrderPrepared] = useState(false);
  const [handoverDone, setHandoverDone] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [caption, setCaption] = useState<string>(FARMER_COPY.bn.help.replyText);

  // Voice AI Agent UI state
  const [agentVisible, setAgentVisible] = useState(false);
  const [agentProcessing, setAgentProcessing] = useState(false);
  const [agentHistory, setAgentHistory] = useState<AgentTurn[]>([]);

  const t = TRANSLATIONS[lang];
  const fCopy = FARMER_COPY[lang];
  const farmerName =
    auth.profile?.fullName ||
    auth.user?.email?.split('@')[0] ||
    fCopy.home.defaultFarmerName;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      return;
    }

    let active = true;
    const loadOrders = () => {
      fetchFarmerOrders()
        .then((rows) => {
          if (active) setOrders(rows);
        })
        .catch(() => {
          // Keep existing state on transient network error
        });
    };

    const loadHarvests = () => {
      fetchHarvests('farmer')
        .then((rows: HarvestListing[]) => {
          if (!active) return;
          setListedHarvests(
            rows.map((h) => ({
              id: h.id,
              productId: h.productId,
              crop: h.crop,
              cropBn: h.cropBn,
              kg: h.kg,
              pricePerKg: h.pricePerKg,
              quote: `${h.kg} kg ${h.crop}`,
              quoteBn: `${formatFarmerNumber(h.kg, 'bn')} কেজি ${h.cropBn}`,
              hasPhoto: false,
              listedAt: h.createdAt ?? new Date().toISOString(),
            }))
          );
        })
        .catch(() => {
          // Keep existing state on transient network error
        });
    };

    const loadReviews = () => {
      fetchReviews('farmer', 'farmer')
        .then((rows) => {
          if (active) setReviews(rows);
        })
        .catch(() => {
          // Keep existing state on transient network error
        });
    };

    loadOrders();
    loadHarvests();
    loadReviews();
    const unsubOrders = subscribeToTableChanges('orders', loadOrders, 'farmer');
    const unsubHarvests = subscribeToTableChanges(
      'harvests',
      loadHarvests,
      'farmer'
    );
    const unsubReviews = subscribeToTableChanges('reviews', loadReviews, 'farmer');

    return () => {
      active = false;
      unsubOrders();
      unsubHarvests();
      unsubReviews();
      stopListening();
      stopSpeaking();
    };
  }, [auth.status]);

  const stopSpeech = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, speechLang: Language = lang) => {
      setCaption(text);
      speakText(text, speechLang, {
        onStart: () => setIsSpeaking(true),
        onDone: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [lang]
  );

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
    setCaption(FARMER_COPY[nextLang].help.replyText);
  };

  const handleNavigateTab = (tab: Screen) => {
    setView(tab);
  };

  const handleOpenOrders = (tab: OrdersSubTab) => {
    setOrdersTab(tab);
    setView('orders');
  };

  const handleConfirmHarvest = (harvest: ListedHarvest) => {
    setListedHarvests((prev) => [harvest, ...prev]);
    void createHarvestListing({
      id: harvest.id,
      productId: harvest.productId,
      crop: harvest.crop,
      cropBn: harvest.cropBn,
      kg: harvest.kg,
      pricePerKg: harvest.pricePerKg,
      farmerName,
      farmerNameBn: farmerName,
    });
    const kgStr = formatFarmerNumber(harvest.kg, lang);
    const cropStr = lang === 'bn' ? harvest.cropBn : harvest.crop;
    speak(fCopy.addHarvest.confirmedSpeech(kgStr, cropStr));
    setView('home');
  };

  const handleMarkPrepared = (order?: Order, schedule?: ScheduleSelection) => {
    setOrderPrepared(true);
    if (order && schedule) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, time: schedule.en, timeBn: schedule.bn } : o
        )
      );
      void updateOrderSchedule('farmer', order.id, schedule.en, schedule.bn);
    }
    speak(fCopy.prepare.readySpeech);
    setOrdersTab('handover');
  };

  const handleCompleteHandover = (order: Order) => {
    setHandoverDone(true);
    speak(fCopy.handover.doneSpeech);
    void completeFarmerHandover(order).then(({ lotCode, qrPayload, handedOverAt }) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, lotCode, qrPayload, farmerHandedOverAt: handedOverAt }
            : o
        )
      );
    });
  };

  const handleSubmitRiderReview = async (
    order: Order,
    rating: number,
    comment: string
  ) => {
    await submitReview('farmer', {
      orderId: order.id,
      reviewerRole: 'farmer',
      reviewerName: farmerName,
      targetRole: 'rider',
      targetName: 'Rider',
      rating,
      comment,
    });
  };

  const updateOrder = (id: string, status: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === id);
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    void updateFarmerOrderStatus(id, status, targetOrder);
    if (status === 'accepted') {
      speak(t.voice.orderConfirmed);
    } else if (status === 'rejected') {
      speak(t.voice.orderSkipped);
    } else {
      setCaption(t.voice.orderMovedPending);
    }
  };

  const executeAgentAction = useCallback(
    (action: FarmerAgentAction, effectiveLang: Language): ExecutedActionRecord => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      switch (action.type) {
        case 'navigate':
          setView(action.view);
          if (action.ordersTab) setOrdersTab(action.ordersTab);
          if (action.moneyTab) setMoneyTab(action.moneyTab);
          break;

        case 'list_harvest': {
          const prod =
            FARM_PRODUCTS.find((p) => p.id === action.productId) ??
            FARM_PRODUCTS[0];
          const kg = Math.max(1, Math.round(action.kg));
          const pricePerKg =
            action.pricePerKg && action.pricePerKg > 0
              ? Math.round(action.pricePerKg)
              : prod.pricePerKg;
          const newHarvest: ListedHarvest = {
            id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: prod.id,
            crop: prod.name,
            cropBn: prod.nameBn,
            kg,
            pricePerKg,
            quote: `“I have ${kg} kg of ${prod.name.toLowerCase()}”`,
            quoteBn: `“${formatFarmerNumber(kg, 'bn')} কেজি ${prod.nameBn} আছে”`,
            hasPhoto: Boolean(action.hasPhoto),
            listedAt: new Date().toISOString(),
          };
          setListedHarvests((prev) => [newHarvest, ...prev]);
          void createHarvestListing({
            id: newHarvest.id,
            productId: newHarvest.productId,
            crop: newHarvest.crop,
            cropBn: newHarvest.cropBn,
            kg: newHarvest.kg,
            pricePerKg: newHarvest.pricePerKg,
            farmerName,
            farmerNameBn: farmerName,
          });
          setView('home');
          break;
        }

        case 'remove_last_harvest':
          setListedHarvests((prev) => {
            if (prev.length === 0) return prev;
            if (!action.productId) return prev.slice(1);
            const idx = prev.findIndex((h) => h.productId === action.productId);
            if (idx === -1) return prev.slice(1);
            return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
          });
          setView('home');
          break;

        case 'accept_featured_order': {
          const target = orders.find((o) => o.status === 'pending');
          if (target) {
            setOrders((prev) =>
              prev.map((o) => (o.id === target.id ? { ...o, status: 'accepted' } : o))
            );
            void updateFarmerOrderStatus(target.id, 'accepted', target);
          }
          setOrdersTab('prepare');
          setView('orders');
          break;
        }

        case 'decline_featured_order': {
          const target = orders.find((o) => o.status === 'pending');
          if (target) {
            setOrders((prev) =>
              prev.map((o) => (o.id === target.id ? { ...o, status: 'rejected' } : o))
            );
            void updateFarmerOrderStatus(target.id, 'rejected', target);
          }
          setOrdersTab('new');
          setView('orders');
          break;
        }

        case 'undo_featured_order': {
          const target = orders.find((o) => o.status !== 'pending');
          if (target) {
            setOrders((prev) =>
              prev.map((o) => (o.id === target.id ? { ...o, status: 'pending' } : o))
            );
            void updateFarmerOrderStatus(target.id, 'pending', target);
          }
          setOrdersTab('new');
          setView('orders');
          break;
        }

        case 'update_order_status': {
          const matchedOrders = orders.filter((order) => {
            if (action.all) return true;
            if (action.orderId && order.id === action.orderId) return true;
            if (action.crop && order.productId === action.crop) return true;
            return false;
          });
          setOrders((prev) =>
            prev.map((order) => {
              const matches =
                action.all ||
                (action.orderId && order.id === action.orderId) ||
                (action.crop && order.productId === action.crop);
              return matches ? { ...order, status: action.status } : order;
            })
          );
          for (const target of matchedOrders) {
            void updateFarmerOrderStatus(target.id, action.status, target);
          }
          setOrdersTab('all');
          setView('orders');
          break;
        }

        case 'mark_order_prepared': {
          const hasAccepted = orders.some((o) => o.status === 'accepted');
          if (!hasAccepted) {
            const firstPending = orders.find((o) => o.status === 'pending');
            if (firstPending) {
              setOrders((prev) =>
                prev.map((o) =>
                  o.id === firstPending.id ? { ...o, status: 'accepted' } : o
                )
              );
              void updateFarmerOrderStatus(
                firstPending.id,
                'accepted',
                firstPending
              );
            }
          }
          setOrderPrepared(true);
          setOrdersTab('handover');
          setView('orders');
          break;
        }

        case 'complete_handover': {
          const activeOrder =
            orders.find((o) => o.status === 'accepted') ??
            orders.find((o) => o.status === 'pending');
          if (activeOrder) {
            if (activeOrder.status !== 'accepted') {
              setOrders((prev) =>
                prev.map((o) =>
                  o.id === activeOrder.id ? { ...o, status: 'accepted' } : o
                )
              );
              void updateFarmerOrderStatus(
                activeOrder.id,
                'accepted',
                activeOrder
              );
            }
            void completeFarmerHandover(activeOrder).then(
              ({ lotCode, qrPayload, handedOverAt }) => {
                setOrders((prev) =>
                  prev.map((o) =>
                    o.id === activeOrder.id
                      ? { ...o, lotCode, qrPayload, farmerHandedOverAt: handedOverAt }
                      : o
                  )
                );
              }
            );
          }
          setOrderPrepared(true);
          setHandoverDone(true);
          setOrdersTab('handover');
          setView('orders');
          break;
        }

        case 'call_driver':
          void Linking.openURL(`tel:${FEATURED_DRIVER_PHONE}`);
          break;

        case 'read_market_rates':
          setView('home');
          break;

        case 'show_money':
          setMoneyTab(action.tab);
          if (action.showDamagePhoto !== undefined) {
            setShowDamagePhoto(action.showDamagePhoto);
          }
          setView('money');
          break;

        case 'submit_dispute':
          setDisputeSubmitted(true);
          setView('help');
          break;

        case 'call_support':
          void Linking.openURL(`tel:${SUPPORT_PHONE}`);
          break;

        case 'change_language':
          setLang(action.lang);
          break;

        case 'read_summary':
          setView('home');
          break;

        case 'sign_out':
          setAgentVisible(false);
          stopSpeech();
          setOrders([]);
          setListedHarvests([]);
          void auth.signOut();
          break;
      }

      return {
        id,
        label: describeAction(action, effectiveLang),
        action,
        success: true,
      };
    },
    [auth, farmerName, orders, stopSpeech]
  );

  const handleAgentCommand = useCallback(
    async (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      stopSpeech();
      setAgentProcessing(true);
      try {
        const snapshot = {
          lang,
          farmerName,
          view,
          ordersTab,
          moneyTab,
          orderPrepared,
          handoverDone,
          disputeSubmitted,
          orders,
          listedHarvests,
        };

        const plan = await planFarmerAgentActions(cleaned, snapshot);

        let replyLang: Language = lang;
        for (const act of plan.actions) {
          if (act.type === 'change_language') {
            replyLang = act.lang;
          }
        }

        const executedRecords = plan.actions.map((act) =>
          executeAgentAction(act, replyLang)
        );

        const turn: AgentTurn = {
          id: `turn-${Date.now()}`,
          transcript: cleaned,
          reply: plan.reply,
          actions: executedRecords,
          engine: plan.engine,
          timestamp: new Date().toISOString(),
        };

        setAgentHistory((prev) => [turn, ...prev].slice(0, 12));
        speak(plan.reply, replyLang);
      } finally {
        setAgentProcessing(false);
      }
    },
    [
      disputeSubmitted,
      executeAgentAction,
      farmerName,
      handoverDone,
      lang,
      listedHarvests,
      moneyTab,
      orderPrepared,
      orders,
      ordersTab,
      speak,
      stopSpeech,
      view,
    ]
  );

  const voice = useVoiceCapture(lang, (transcript) => {
    void handleAgentCommand(transcript);
  });

  const handleVoicePress = () => {
    stopSpeech();
    setAgentVisible(true);
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    if (voice.isSpeechSupported) {
      voice.startListening();
    }
  };

  const handleToggleAgentMic = () => {
    if (voice.isListening) {
      voice.stopListening();
    } else {
      stopSpeech();
      voice.startListening();
    }
  };

  const handleCloseAgent = () => {
    voice.stopListening();
    voice.clearVoiceError();
    setAgentVisible(false);
  };

  if (auth.status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={COLORS.primaryDark} />
          <Text style={styles.loadingText}>
            {lang === 'bn' ? 'সেশন যাচাই হচ্ছে...' : 'Checking session...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (auth.status !== 'authenticated') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <VoiceRegistrationScreen
          lang={lang}
          isConfigured={auth.isConfigured}
          submitting={auth.submitting}
          authError={auth.error}
          authNotice={auth.notice}
          onChangeLang={handleChangeLang}
          onSpeak={handleToggleSpeak}
          onSignIn={auth.signIn}
          onSignUp={auth.signUp}
          onClearFeedback={auth.clearFeedback}
        />
      </SafeAreaView>
    );
  }

  const activeNavScreen: Screen = view === 'add_harvest' ? 'home' : view;
  const latestTurn = agentHistory[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>
        {view === 'home' && (
          <HomeScreen
            lang={lang}
            farmerName={farmerName}
            orders={orders}
            orderPrepared={orderPrepared}
            handoverDone={handoverDone}
            listedHarvests={listedHarvests}
            onChangeLang={handleChangeLang}
            onSpeakText={handleToggleSpeak}
            onSignOut={() => {
              stopSpeech();
              setOrders([]);
              setListedHarvests([]);
              void auth.signOut();
            }}
            onOpenAddHarvest={() => setView('add_harvest')}
            onOpenOrders={handleOpenOrders}
            onNavigate={handleNavigateTab}
          />
        )}

        {view === 'add_harvest' && (
          <AddHarvestScreen
            lang={lang}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onBack={() => setView('home')}
            onSpeak={handleToggleSpeak}
            onConfirmHarvest={handleConfirmHarvest}
          />
        )}

        {view === 'orders' && (
          <OrdersScreen
            lang={lang}
            activeTab={ordersTab}
            orders={orders}
            orderPrepared={orderPrepared}
            handoverDone={handoverDone}
            isSpeaking={isSpeaking}
            onChangeTab={setOrdersTab}
            onChangeLang={handleChangeLang}
            onBack={() => setView('home')}
            onSpeak={handleToggleSpeak}
            onMarkPrepared={handleMarkPrepared}
            onCompleteHandover={handleCompleteHandover}
            onSubmitRiderReview={handleSubmitRiderReview}
            onUpdateOrder={updateOrder}
            onGoToMoney={() => setView('money')}
          />
        )}

        {view === 'money' && (
          <MoneyScreen
            lang={lang}
            activeTab={moneyTab}
            showDamagePhoto={showDamagePhoto}
            orders={orders}
            reviews={reviews}
            isSpeaking={isSpeaking}
            onChangeTab={setMoneyTab}
            onToggleDamagePhoto={() => setShowDamagePhoto((prev) => !prev)}
            onChangeLang={handleChangeLang}
            onBack={() => setView('home')}
            onSpeak={handleToggleSpeak}
            onDisputePress={() => {
              setView('help');
              speak(fCopy.help.replyText);
            }}
          />
        )}

        {view === 'help' && (
          <HelpScreen
            lang={lang}
            listening={voice.isListening}
            isSpeaking={isSpeaking}
            caption={caption}
            lastTranscript={latestTurn?.transcript}
            lastActions={latestTurn?.actions}
            disputeSubmitted={disputeSubmitted}
            onSubmitDispute={() => setDisputeSubmitted(true)}
            onChangeLang={handleChangeLang}
            onBack={() => setView('home')}
            onSpeak={handleToggleSpeak}
            onVoicePress={handleVoicePress}
          />
        )}
      </View>

      <BottomNav
        activeScreen={activeNavScreen}
        lang={lang}
        pendingCount={pendingCount}
        listening={voice.isListening || agentProcessing}
        onNavigate={handleNavigateTab}
        onVoicePress={handleVoicePress}
      />

      <VoiceAgentModal
        visible={agentVisible}
        lang={lang}
        isListening={voice.isListening}
        isProcessing={agentProcessing}
        isSpeaking={isSpeaking}
        liveTranscript={voice.liveTranscript}
        voiceError={voice.voiceError}
        history={agentHistory}
        onClose={handleCloseAgent}
        onToggleListening={handleToggleAgentMic}
        onSubmitCommand={(text) => void handleAgentCommand(text)}
        onSpeak={handleToggleSpeak}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0,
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
    color: COLORS.primaryDark,
  },
});
