import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  AnimatedScreenTransition,
  COLORS,
  completeFarmerHandover,
  createHarvestListing,
  deleteHarvestListing,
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
  submitHelplineQuery,
  submitReview,
  subscribeToTableChanges,
  SUPPORT_PHONE,
  TRANSLATIONS,
  updateFarmerOrderStatus,
  updateOrderSchedule,
  useRoleAuth,
} from '@krishi/shared';
import {
  buildExecutedReply,
  buildSellPhotoConfirmationPlan,
  describeAction,
  planFarmerAgentActions,
} from './src/agent/farmerAgentPlanner';
import {
  AgentTurn,
  ExecutedActionRecord,
  FarmerAgentAction,
  MoneyTab,
  PendingConfirmation,
  PendingFollowUp,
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
  const [pendingFollowUp, setPendingFollowUp] = useState<PendingFollowUp | null>(
    null
  );
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);
  const [agentCameraOpen, setAgentCameraOpen] = useState(false);
  const [cameraCaptureSignal, setCameraCaptureSignal] = useState(0);

  const agentVisibleRef = useRef(agentVisible);
  const startVoiceRef = useRef<() => void>(() => {});

  useEffect(() => {
    agentVisibleRef.current = agentVisible;
  }, [agentVisible]);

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
              hasPhoto: Boolean(h.photoUrl),
              photoUri: h.photoUrl ?? undefined,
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
    (text: string, speechLang: Language = lang, autoListen = false) => {
      setCaption(text);
      speakText(text, speechLang, {
        onStart: () => setIsSpeaking(true),
        onDone: () => {
          setIsSpeaking(false);
          if (autoListen) {
            setTimeout(() => {
              startVoiceRef.current();
            }, 260);
          }
        },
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
      photoUrl: harvest.photoUri ?? null,
    }).then((publicUrl) => {
      if (!publicUrl) return;
      setListedHarvests((prev) =>
        prev.map((h) =>
          h.id === harvest.id ? { ...h, hasPhoto: true, photoUri: publicUrl } : h
        )
      );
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
    (
      action: FarmerAgentAction,
      effectiveLang: Language,
      workingOrders: Order[]
    ): { record: ExecutedActionRecord; nextOrders: Order[] } => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      let nextOrders = workingOrders;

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
          const cropEn = action.cropName?.trim() || prod.name;
          const cropBn = action.cropNameBn?.trim() || cropEn || prod.nameBn;
          const scheduleNoteEn = action.scheduleEn ? ` • ${action.scheduleEn}` : '';
          const scheduleNoteBn = action.scheduleBn ? ` • ${action.scheduleBn}` : '';

          const newHarvest: ListedHarvest = {
            id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: prod.id,
            crop: cropEn,
            cropBn,
            kg,
            pricePerKg,
            quote: `${kg} kg ${cropEn}${scheduleNoteEn}`,
            quoteBn: `${formatFarmerNumber(kg, 'bn')} কেজি ${cropBn}${scheduleNoteBn}`,
            hasPhoto: Boolean(action.hasPhoto || action.photoUri),
            photoUri: action.photoUri,
            listedAt: new Date().toISOString(),
          };
          setAgentCameraOpen(false);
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
            photoUrl: newHarvest.photoUri ?? null,
          }).then((publicUrl) => {
            if (!publicUrl) return;
            setListedHarvests((prev) =>
              prev.map((h) =>
                h.id === newHarvest.id
                  ? { ...h, hasPhoto: true, photoUri: publicUrl }
                  : h
              )
            );
          });
          setView('home');
          break;
        }

        case 'remove_last_harvest': {
          const targetHarvest = action.productId
            ? listedHarvests.find((h) => h.productId === action.productId) ??
              listedHarvests[0]
            : listedHarvests[0];
          if (targetHarvest) {
            setListedHarvests((prev) =>
              prev.filter((h) => h.id !== targetHarvest.id)
            );
            void deleteHarvestListing(targetHarvest.id);
          }
          setView('home');
          break;
        }

        case 'accept_featured_order': {
          const target = workingOrders.find((o) => o.status === 'pending');
          if (target) {
            nextOrders = workingOrders.map((o) =>
              o.id === target.id ? { ...o, status: 'accepted' } : o
            );
            setOrders(nextOrders);
            void updateFarmerOrderStatus(target.id, 'accepted', target);
          }
          setOrdersTab('prepare');
          setView('orders');
          break;
        }

        case 'decline_featured_order': {
          const target = workingOrders.find((o) => o.status === 'pending');
          if (target) {
            nextOrders = workingOrders.map((o) =>
              o.id === target.id ? { ...o, status: 'rejected' } : o
            );
            setOrders(nextOrders);
            void updateFarmerOrderStatus(target.id, 'rejected', target);
          }
          setOrdersTab('new');
          setView('orders');
          break;
        }

        case 'undo_featured_order': {
          const target = workingOrders.find((o) => o.status !== 'pending');
          if (target) {
            nextOrders = workingOrders.map((o) =>
              o.id === target.id ? { ...o, status: 'pending' } : o
            );
            setOrders(nextOrders);
            void updateFarmerOrderStatus(target.id, 'pending', target);
          }
          setOrdersTab('new');
          setView('orders');
          break;
        }

        case 'update_order_status': {
          const matchesTarget = (order: Order) =>
            Boolean(
              action.all ||
                (action.orderId && order.id === action.orderId) ||
                (action.crop && order.productId === action.crop)
            );
          const matchedOrders = workingOrders.filter(matchesTarget);
          nextOrders = workingOrders.map((order) =>
            matchesTarget(order) ? { ...order, status: action.status } : order
          );
          setOrders(nextOrders);
          for (const target of matchedOrders) {
            void updateFarmerOrderStatus(target.id, action.status, target);
          }
          setOrdersTab(action.status === 'accepted' ? 'prepare' : 'all');
          setView('orders');
          break;
        }

        case 'mark_order_prepared': {
          let target =
            (action.orderId
              ? workingOrders.find((o) => o.id === action.orderId)
              : undefined) ??
            workingOrders.find((o) => o.status === 'accepted') ??
            workingOrders.find((o) => o.status === 'pending');

          if (target && target.status !== 'accepted') {
            nextOrders = workingOrders.map((o) =>
              o.id === target!.id ? { ...o, status: 'accepted' } : o
            );
            setOrders(nextOrders);
            void updateFarmerOrderStatus(target.id, 'accepted', target);
            target = { ...target, status: 'accepted' };
          }

          if (target && action.scheduleEn && action.scheduleBn) {
            nextOrders = nextOrders.map((o) =>
              o.id === target!.id
                ? { ...o, time: action.scheduleEn!, timeBn: action.scheduleBn! }
                : o
            );
            setOrders(nextOrders);
            void updateOrderSchedule(
              'farmer',
              target.id,
              action.scheduleEn,
              action.scheduleBn
            );
          }

          setOrderPrepared(true);
          setOrdersTab('handover');
          setView('orders');
          break;
        }

        case 'complete_handover': {
          const activeOrder =
            (action.orderId
              ? workingOrders.find((o) => o.id === action.orderId)
              : undefined) ??
            workingOrders.find((o) => o.status === 'accepted') ??
            workingOrders.find((o) => o.status === 'pending');

          if (activeOrder) {
            if (activeOrder.status !== 'accepted') {
              nextOrders = workingOrders.map((o) =>
                o.id === activeOrder.id ? { ...o, status: 'accepted' } : o
              );
              setOrders(nextOrders);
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

        case 'rate_rider': {
          const targetOrder =
            (action.orderId
              ? workingOrders.find((o) => o.id === action.orderId)
              : undefined) ??
            workingOrders.find((o) => o.status === 'accepted') ??
            workingOrders[0];
          if (targetOrder) {
            void submitReview('farmer', {
              orderId: targetOrder.id,
              reviewerRole: 'farmer',
              reviewerName: farmerName,
              targetRole: 'rider',
              targetName: 'Rider',
              rating: action.rating,
              comment: action.comment ?? '',
            });
          }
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
        record: {
          id,
          label: describeAction(action, effectiveLang),
          action,
          success: true,
        },
        nextOrders,
      };
    },
    [auth, farmerName, listedHarvests, stopSpeech]
  );

  const runActionsSequentially = useCallback(
    async (actions: FarmerAgentAction[], effectiveLang: Language) => {
      const executedRecords: ExecutedActionRecord[] = [];
      let workingOrders = orders;
      for (let i = 0; i < actions.length; i += 1) {
        if (i > 0) {
          await new Promise((resolve) => setTimeout(resolve, 420));
        }
        const result = executeAgentAction(
          actions[i],
          effectiveLang,
          workingOrders
        );
        executedRecords.push(result.record);
        workingOrders = result.nextOrders;
      }
      return executedRecords;
    },
    [executeAgentAction, orders]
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
          agentHistory,
      disputeSubmitted,
          pendingFollowUp,
          pendingConfirmation,
          orders,
          listedHarvests,
          recentTurns: agentHistory.slice(0, 4).map((t) => ({
            transcript: t.transcript,
            reply: t.reply,
          })),
        };

        const plan = await planFarmerAgentActions(cleaned, snapshot);

        let replyLang: Language = lang;
        for (const act of plan.actions) {
          if (act.type === 'change_language') {
            replyLang = act.lang;
          }
        }

        const executedRecords = await runActionsSequentially(
          plan.actions,
          replyLang
        );

        setPendingFollowUp(plan.nextFollowUp ?? null);
        setPendingConfirmation(plan.pendingConfirmation ?? null);
        if (plan.openCamera) {
          setAgentCameraOpen(true);
        } else if (plan.nextFollowUp?.kind !== 'capture_photo') {
          setAgentCameraOpen(false);
        }
        if (plan.triggerCameraCapture) {
          setCameraCaptureSignal((n) => n + 1);
        }

        const turn: AgentTurn = {
          id: `turn-${Date.now()}`,
          transcript: cleaned,
          reply: plan.reply,
          actions: executedRecords,
          engine: plan.engine,
          timestamp: new Date().toISOString(),
        };

        setAgentHistory((prev) => [turn, ...prev].slice(0, 12));

        if (view === 'help' || executedRecords.some((r) => r.action.type === 'submit_dispute')) {
          void submitHelplineQuery({
            role: 'farmer',
            userName: farmerName,
            question: cleaned,
            answer: plan.reply,
            lang: replyLang,
            isDispute: executedRecords.some((r) => r.action.type === 'submit_dispute'),
          });
        }

        const shouldAutoListen = Boolean(
          plan.pendingConfirmation || plan.nextFollowUp
        );
        speak(plan.reply, replyLang, shouldAutoListen);
      } finally {
        setAgentProcessing(false);
      }
    },
    [
      agentHistory,
      disputeSubmitted,
      farmerName,
      handoverDone,
      lang,
      listedHarvests,
      moneyTab,
      orderPrepared,
      orders,
      ordersTab,
      pendingConfirmation,
      pendingFollowUp,
      runActionsSequentially,
      speak,
      stopSpeech,
      view,
    ]
  );

  const handleAgentCameraCaptured = useCallback(
    (photoUri: string) => {
      setAgentCameraOpen(false);
      if (pendingFollowUp?.kind !== 'capture_photo') return;
      const snapshot = {
        lang,
        farmerName,
        view,
        ordersTab,
        moneyTab,
        orderPrepared,
        handoverDone,
        disputeSubmitted,
        pendingFollowUp,
        pendingConfirmation,
        orders,
        listedHarvests,
      };
      const nextPlan = buildSellPhotoConfirmationPlan(
        pendingFollowUp.draft,
        photoUri,
        snapshot
      );
      setPendingFollowUp(null);
      setPendingConfirmation(nextPlan.pendingConfirmation ?? null);
      const turn: AgentTurn = {
        id: `turn-${Date.now()}`,
        transcript: lang === 'bn' ? 'ফসলের ছবি তোলা হয়েছে' : 'Product photo captured',
        reply: nextPlan.reply,
        actions: [],
        engine: 'local',
        timestamp: new Date().toISOString(),
      };
      setAgentHistory((prev) => [turn, ...prev].slice(0, 12));
      speak(nextPlan.reply, lang, true);
    },
    [
      disputeSubmitted,
      farmerName,
      handoverDone,
      lang,
      listedHarvests,
      moneyTab,
      orderPrepared,
      orders,
      ordersTab,
      pendingConfirmation,
      pendingFollowUp,
      speak,
      view,
    ]
  );

  const handleAgentCameraSkipped = useCallback(() => {
    setAgentCameraOpen(false);
    if (pendingFollowUp?.kind !== 'capture_photo') return;
    const snapshot = {
      lang,
      farmerName,
      view,
      ordersTab,
      moneyTab,
      orderPrepared,
      handoverDone,
      disputeSubmitted,
      pendingFollowUp,
      pendingConfirmation,
      orders,
      listedHarvests,
    };
    const nextPlan = buildSellPhotoConfirmationPlan(
      pendingFollowUp.draft,
      undefined,
      snapshot
    );
    setPendingFollowUp(null);
    setPendingConfirmation(nextPlan.pendingConfirmation ?? null);
    const turn: AgentTurn = {
      id: `turn-${Date.now()}`,
      transcript: lang === 'bn' ? 'ছবি ছাড়া এগিয়ে যাও' : 'Skip photo',
      reply: nextPlan.reply,
      actions: [],
      engine: 'local',
      timestamp: new Date().toISOString(),
    };
    setAgentHistory((prev) => [turn, ...prev].slice(0, 12));
    speak(nextPlan.reply, lang, true);
  }, [
    disputeSubmitted,
    farmerName,
    handoverDone,
    lang,
    listedHarvests,
    moneyTab,
    orderPrepared,
    orders,
    ordersTab,
    pendingConfirmation,
    pendingFollowUp,
    speak,
    view,
  ]);

  const handleConfirmPending = useCallback(async () => {
    if (!pendingConfirmation || agentProcessing) return;
    stopSpeech();
    setAgentProcessing(true);
    try {
      const actionsToRun = pendingConfirmation.actions;
      const executedRecords = await runActionsSequentially(actionsToRun, lang);
      const reply = buildExecutedReply(actionsToRun, lang);
      setPendingConfirmation(null);
      setPendingFollowUp(null);

      const turn: AgentTurn = {
        id: `turn-${Date.now()}`,
        transcript: lang === 'bn' ? 'হ্যাঁ, নিশ্চিত' : 'Yes, confirm',
        reply,
        actions: executedRecords,
        engine: 'local',
        timestamp: new Date().toISOString(),
      };
      setAgentHistory((prev) => [turn, ...prev].slice(0, 12));
      speak(reply, lang);
    } finally {
      setAgentProcessing(false);
    }
  }, [agentProcessing, lang, pendingConfirmation, runActionsSequentially, speak, stopSpeech]);

  const handleCancelPending = useCallback(() => {
    stopSpeech();
    const reply =
      lang === 'bn' ? 'ঠিক আছে, কাজটি বাতিল করা হয়েছে।' : 'Okay, cancelled.';
    setPendingConfirmation(null);
    setPendingFollowUp(null);
    const turn: AgentTurn = {
      id: `turn-${Date.now()}`,
      transcript: lang === 'bn' ? 'বাতিল' : 'Cancel',
      reply,
      actions: [],
      engine: 'local',
      timestamp: new Date().toISOString(),
    };
    setAgentHistory((prev) => [turn, ...prev].slice(0, 12));
    speak(reply, lang);
  }, [lang, speak, stopSpeech]);

  const voice = useVoiceCapture(lang, (transcript) => {
    void handleAgentCommand(transcript);
  });

  useEffect(() => {
    startVoiceRef.current = () => {
      if (
        agentVisibleRef.current &&
        voice.isSpeechSupported &&
        !voice.isListening
      ) {
        voice.startListening();
      }
    };
  }, [voice]);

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
    setPendingFollowUp(null);
    setPendingConfirmation(null);
    setAgentCameraOpen(false);
    setAgentVisible(false);
  };

  if (auth.status === 'loading') {
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.primaryDark} />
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
      </SafeAreaProvider>
    );
  }

  const activeNavScreen: Screen = view === 'add_harvest' ? 'home' : view;
  const latestTurn = agentHistory[0];

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >

      <View style={styles.content}>
        <AnimatedScreenTransition transitionKey={view}>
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
            agentDraft={
              pendingFollowUp?.kind === 'sell_crop' ||
              pendingFollowUp?.kind === 'capture_photo'
                ? pendingFollowUp.draft
                : pendingConfirmation?.actions.find((a) => a.type === 'list_harvest')
                  ? (pendingConfirmation.actions.find(
                      (a) => a.type === 'list_harvest'
                    ) as Extract<FarmerAgentAction, { type: 'list_harvest' }>)
                  : null
            }
            cameraOpen={agentCameraOpen}
            cameraCaptureSignal={cameraCaptureSignal}
            onCameraCaptured={handleAgentCameraCaptured}
            onCameraSkipped={handleAgentCameraSkipped}
            onCameraClose={() => setAgentCameraOpen(false)}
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
            farmerName={farmerName}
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
        </AnimatedScreenTransition>
      </View>

      <VoiceAgentModal
        visible={agentVisible}
        lang={lang}
        isListening={voice.isListening}
        isProcessing={agentProcessing}
        isSpeaking={isSpeaking}
        liveTranscript={voice.liveTranscript}
        voiceError={voice.voiceError}
        history={agentHistory}
        pendingConfirmation={pendingConfirmation}
        awaitingFollowUp={Boolean(pendingFollowUp)}
        onClose={handleCloseAgent}
        onToggleListening={handleToggleAgentMic}
        onSubmitCommand={(text) => void handleAgentCommand(text)}
        onConfirmPending={() => void handleConfirmPending()}
        onCancelPending={handleCancelPending}
        onSpeak={handleToggleSpeak}
      />

      <BottomNav
        activeScreen={activeNavScreen}
        lang={lang}
        pendingCount={pendingCount}
        listening={voice.isListening || agentProcessing}
        hideVoiceBar={agentVisible}
        onNavigate={handleNavigateTab}
        onVoicePress={handleVoicePress}
      />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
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
    color: COLORS.primaryDark,
  },
});
