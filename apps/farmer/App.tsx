import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  startListening,
  stopListening,
  stopSpeaking,
  submitReview,
  subscribeToTableChanges,
  TRANSLATIONS,
  updateFarmerOrderStatus,
  updateOrderSchedule,
  useRoleAuth,
} from '@krishi/shared';
import { BottomNav } from './src/components/BottomNav';
import {
  FARMER_COPY,
  FarmerView,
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
  const [listedHarvests, setListedHarvests] = useState<ListedHarvest[]>([]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [orderPrepared, setOrderPrepared] = useState(false);
  const [handoverDone, setHandoverDone] = useState(false);

  const [listening, setListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [caption, setCaption] = useState<string>(FARMER_COPY.bn.help.replyText);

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

  const handleVoicePress = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }

    stopSpeech();
    setView('help');
    setListening(true);

    startListening(lang, {
      onInterim: (transcript) => {
        setCaption(transcript);
      },
      onResult: (transcript) => {
        setListening(false);
        setCaption(transcript);
        const reply =
          lang === 'bn'
            ? `আপনি বলেছেন: "${transcript}"। ${fCopy.help.replyText}`
            : `You said: "${transcript}". ${fCopy.help.replyText}`;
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
            orders={orders}
            reviews={reviews}
            isSpeaking={isSpeaking}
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
            listening={listening}
            isSpeaking={isSpeaking}
            caption={caption}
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
        listening={listening}
        onNavigate={handleNavigateTab}
        onVoicePress={handleVoicePress}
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
