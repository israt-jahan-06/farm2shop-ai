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
  advanceRiderTripStage,
  fetchRiderTrips,
  Language,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTab,
  RiderTrip,
  RiderTripStage,
  speakText,
  stopSpeaking,
  subscribeToTableChanges,
  useRoleAuth,
} from '@krishi/shared';
import { RiderBottomNav } from './src/components/RiderBottomNav';
import { RiderAuthScreen } from './src/screens/RiderAuthScreen';
import { RiderEarningsScreen } from './src/screens/RiderEarningsScreen';
import { RiderHomeScreen } from './src/screens/RiderHomeScreen';
import { RiderTripScreen } from './src/screens/RiderTripScreen';

const NEXT_STAGE: Record<RiderTripStage, RiderTripStage> = {
  assigned: 'picked_up',
  picked_up: 'in_transit',
  in_transit: 'delivered',
  delivered: 'delivered',
};

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const auth = useRoleAuth('rider', lang);
  const [tab, setTab] = useState<RiderTab>('trips');
  const [trips, setTrips] = useState<RiderTrip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const t = RIDER_TRANSLATIONS[lang];
  const activeTrip = trips.find((item) => item.id === selectedTripId) ?? trips[0];
  const pendingCount = trips.filter((item) => item.stage !== 'delivered').length;

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      return;
    }

    let active = true;
    const loadTrips = () => {
      fetchRiderTrips()
        .then((rows) => {
          if (!active) return;
          setTrips(rows);
          if (rows.length > 0) {
            setSelectedTripId((prev) => prev || rows[0].id);
          }
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    loadTrips();
    const unsubscribe = subscribeToTableChanges(
      'rider_trips',
      loadTrips,
      'rider'
    );

    return () => {
      active = false;
      unsubscribe();
      stopSpeaking();
    };
  }, [auth.status]);

  const stopSpeech = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const speak = (text: string, speechLang: Language = lang) => {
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
  };

  const handleAdvanceStage = (tripId: string) => {
    const target = trips.find((item) => item.id === tripId);
    if (!target) return;

    const next = NEXT_STAGE[target.stage];
    setTrips((prev) =>
      prev.map((item) => (item.id === tripId ? { ...item, stage: next } : item))
    );
    void advanceRiderTripStage(tripId, next);

    if (next === 'picked_up') {
      speak(t.route.speechPickedUp);
    } else if (next === 'in_transit') {
      speak(t.route.speechInTransit);
    } else {
      speak(t.route.speechDelivered);
    }
  };

  if (auth.status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={RIDER_COLORS.teal} />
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
        <RiderAuthScreen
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
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>
        {tab === 'trips' && (
          <RiderHomeScreen
            lang={lang}
            profile={auth.profile}
            trips={trips}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onSpeak={handleToggleSpeak}
            onSignOut={() => {
              stopSpeech();
              setTrips([]);
              void auth.signOut();
            }}
            onOpenTrip={(tripId) => {
              setSelectedTripId(tripId);
              setTab('route');
            }}
          />
        )}

        {tab === 'route' && activeTrip && (
          <RiderTripScreen
            lang={lang}
            trip={activeTrip}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onBack={() => setTab('trips')}
            onSpeak={handleToggleSpeak}
            onAdvanceStage={handleAdvanceStage}
          />
        )}

        {tab === 'earnings' && (
          <RiderEarningsScreen
            lang={lang}
            trips={trips}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onBack={() => setTab('trips')}
            onSpeak={handleToggleSpeak}
          />
        )}
      </View>

      <RiderBottomNav
        activeTab={tab}
        lang={lang}
        pendingCount={pendingCount}
        onSelectTab={setTab}
        onVoiceGuide={() => handleToggleSpeak(t.home.guideSpeech)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: RIDER_COLORS.bg,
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
    color: RIDER_COLORS.teal,
  },
});
