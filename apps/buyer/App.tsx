import React, { useEffect, useState } from 'react';
import { Platform, SafeAreaView, StatusBar, StyleSheet, View } from 'react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  BuyerOrder,
  BuyerOrderFlow,
  BuyerTab,
  createBuyerOrder,
  fetchBuyerOrders,
  fetchHarvests,
  FloatingAiButton,
  HarvestListing,
  Language,
  markBuyerOrderDelivered,
  ProductId,
  speakText,
  startListening,
  stopListening,
  stopSpeaking,
  subscribeToTableChanges,
} from '@krishi/shared';
import { BuyerBottomNav } from './src/components/BuyerBottomNav';
import { BuyerAuthScreen } from './src/screens/BuyerAuthScreen';
import { BuyerHomeScreen } from './src/screens/BuyerHomeScreen';
import { BuyerInsightsScreen } from './src/screens/BuyerInsightsScreen';
import { BuyerOrdersScreen } from './src/screens/BuyerOrdersScreen';
import { BuyerStoreScreen } from './src/screens/BuyerStoreScreen';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [storeProfile, setStoreProfile] = useState({
    shopName: 'আমার দোকান',
    ownerName: '',
    phone: '',
  });
  const [lang, setLang] = useState<Language>('bn');
  const [buyerTab, setBuyerTab] = useState<BuyerTab>('home');
  const [buyerOrderFlow, setBuyerOrderFlow] = useState<BuyerOrderFlow>('list');
  const [buyerOrders, setBuyerOrders] = useState<BuyerOrder[]>([]);
  const [harvests, setHarvests] = useState<HarvestListing[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [listening, setListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [caption, setCaption] = useState<string>(BUYER_TRANSLATIONS.bn.ai.greeting);

  const b = BUYER_TRANSLATIONS[lang];
  const activeOrderCount = buyerOrders.filter((o) => o.status === 'active').length;

  useEffect(() => {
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
      fetchHarvests()
        .then((rows) => {
          if (active) setHarvests(rows);
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    loadOrders();
    loadHarvests();
    const unsubOrders = subscribeToTableChanges('buyer_orders', loadOrders);
    const unsubHarvests = subscribeToTableChanges('harvests', loadHarvests);

    return () => {
      active = false;
      unsubOrders();
      unsubHarvests();
      stopListening();
      stopSpeaking();
    };
  }, []);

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
    void createBuyerOrder(newOrder, storeProfile.shopName);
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

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <BuyerAuthScreen
          lang={lang}
          onChangeLang={handleChangeLang}
          onAuthenticated={(profile) => {
            setStoreProfile(profile);
            setIsAuthenticated(true);
          }}
        />
      </SafeAreaView>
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>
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
            flow={buyerOrderFlow}
            selectedOrderId={selectedOrderId}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onChangeFlow={handleOrdersFlow}
            onSpeak={handleToggleSpeak}
            onConfirmNewOrder={handleConfirmNewOrder}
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
            storeProfile={storeProfile}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onMicPress={handleVoicePress}
            onSpeak={handleToggleSpeak}
          />
        )}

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUYER_COLORS.bg,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0,
  },
  content: {
    flex: 1,
  },
});
