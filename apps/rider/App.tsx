import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Headphones } from 'lucide-react-native';
import {
  advanceRiderTripStage,
  AnimatedPressableScale,
  AnimatedScreenTransition,
  fetchReviews,
  fetchRiderTrips,
  HelplineFaqModal,
  Language,
  OrderReview,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTab,
  RiderTrip,
  RiderTripStage,
  speakText,
  stopSpeaking,
  submitReview,
  subscribeToTableChanges,
  updateOrderSchedule,
  useRoleAuth,
  verifyRiderTripQr,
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
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const t = RIDER_TRANSLATIONS[lang];
  const riderName =
    auth.profile?.fullName || auth.user?.email?.split('@')[0] || 'Rider';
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

    const loadReviews = () => {
      fetchReviews('rider', 'rider')
        .then((rows) => {
          if (active) setReviews(rows);
        })
        .catch(() => {
          // Keep current state on transient network error
        });
    };

    loadTrips();
    loadReviews();
    const unsubscribe = subscribeToTableChanges(
      'rider_trips',
      loadTrips,
      'rider'
    );
    const unsubReviews = subscribeToTableChanges('reviews', loadReviews, 'rider');

    return () => {
      active = false;
      unsubscribe();
      unsubReviews();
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

  const handleVerifyTripQr = async (tripId: string) => {
    const verifiedAt = await verifyRiderTripQr(tripId);
    setTrips((prev) =>
      prev.map((item) =>
        item.id === tripId
          ? { ...item, riderQrVerified: true, riderQrVerifiedAt: verifiedAt }
          : item
      )
    );
  };

  const handleSubmitTripReview = async (
    trip: RiderTrip,
    rating: number,
    comment: string
  ) => {
    await submitReview('rider', {
      orderId: trip.id,
      reviewerRole: 'rider',
      reviewerName: riderName,
      targetRole: 'buyer',
      targetName: trip.buyerName,
      rating,
      comment,
    });
  };

  const handleUpdateTripSchedule = (
    tripId: string,
    slotEn: string,
    slotBn: string
  ) => {
    setTrips((prev) =>
      prev.map((item) =>
        item.id === tripId
          ? { ...item, pickupTime: slotEn, pickupTimeBn: slotBn }
          : item
      )
    );
    void updateOrderSchedule('rider', tripId, slotEn, slotBn);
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
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={RIDER_COLORS.teal} />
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
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >

      <View style={styles.content}>
        <AnimatedScreenTransition transitionKey={tab}>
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
            onVerifyQr={handleVerifyTripQr}
            onUpdateSchedule={handleUpdateTripSchedule}
            onSubmitReview={handleSubmitTripReview}
            onAdvanceStage={handleAdvanceStage}
          />
        )}

        {tab === 'earnings' && (
          <RiderEarningsScreen
            lang={lang}
            trips={trips}
            reviews={reviews}
            isSpeaking={isSpeaking}
            onChangeLang={handleChangeLang}
            onBack={() => setTab('trips')}
            onSpeak={handleToggleSpeak}
          />
        )}
        </AnimatedScreenTransition>

        <AnimatedPressableScale
          style={styles.helpFab}
          onPress={() => setHelpOpen(true)}
          accessibilityLabel={lang === 'bn' ? 'হেল্পলাইন ও প্রশ্ন' : 'Helpline & FAQ'}
        >
          <Headphones color={RIDER_COLORS.teal} size={18} strokeWidth={2.3} />
        </AnimatedPressableScale>
      </View>

      <RiderBottomNav
        activeTab={tab}
        lang={lang}
        pendingCount={pendingCount}
        onSelectTab={setTab}
        onVoiceGuide={() => handleToggleSpeak(t.home.guideSpeech)}
      />

      <HelplineFaqModal
        visible={helpOpen}
        role="rider"
        lang={lang}
        userName={riderName}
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
    backgroundColor: RIDER_COLORS.bg,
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
    color: RIDER_COLORS.teal,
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
    borderColor: '#D6ECEA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 5,
  },
});
