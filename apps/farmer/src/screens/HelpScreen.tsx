import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Check,
  CheckCircle2,
  Headphones,
  MessageCircleQuestion,
  Mic,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react-native';
import {
  AnimatedCardEntrance,
  AnimatedPressableScale,
  AnimatedWaveBars,
  cardShadow,
  COLORS,
  FaqEntry,
  fetchFixedFaqs,
  fetchSampledPastQuestions,
  HelplineQueryRecord,
  Language,
  matchFaqAnswer,
  submitHelplineQuery,
  subscribeToHelplineUpdates,
  SUPPORT_PHONE,
} from '@krishi/shared';
import { ExecutedActionRecord } from '../agent/types';
import { ScreenHeader } from '../components/ScreenHeader';
import { FARMER_COPY } from '../farmerContent';

type HelpScreenProps = {
  lang: Language;
  farmerName?: string;
  listening: boolean;
  isSpeaking: boolean;
  caption: string;
  lastTranscript?: string;
  lastActions?: ExecutedActionRecord[];
  disputeSubmitted: boolean;
  onSubmitDispute: () => void;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
  onVoicePress: () => void;
};

export function HelpScreen({
  lang,
  farmerName,
  listening,
  isSpeaking,
  caption,
  lastTranscript,
  lastActions = [],
  disputeSubmitted,
  onSubmitDispute,
  onChangeLang,
  onBack,
  onSpeak,
  onVoicePress,
}: HelpScreenProps) {
  const vs = FARMER_COPY[lang].help;

  const [fixedFaqs, setFixedFaqs] = useState<FaqEntry[]>([]);
  const [pastQuestions, setPastQuestions] = useState<HelplineQueryRecord[]>([]);
  const [loadingFaq, setLoadingFaq] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
  const [pulseAnim] = useState(() => new Animated.Value(1));

  const loadHelplineData = useCallback(async () => {
    const [faqs, sampled] = await Promise.all([
      fetchFixedFaqs('farmer'),
      fetchSampledPastQuestions('farmer', 5),
    ]);
    setFixedFaqs(faqs);
    setPastQuestions(sampled);
    setLoadingFaq(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchFixedFaqs('farmer'), fetchSampledPastQuestions('farmer', 5)])
      .then(([faqs, sampled]) => {
        if (!active) return;
        setFixedFaqs(faqs);
        setPastQuestions(sampled);
      })
      .finally(() => {
        if (active) setLoadingFaq(false);
      });
    const unsub = subscribeToHelplineUpdates('farmer', () => {
      void loadHelplineData();
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadHelplineData]);

  useEffect(() => {
    if (!listening) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [listening, pulseAnim]);

  const handleAskHelpline = async () => {
    const trimmed = questionInput.trim();
    if (!trimmed || submittingQuestion) return;
    setSubmittingQuestion(true);
    try {
      const matched = matchFaqAnswer(trimmed, fixedFaqs, lang);
      const reply =
        matched ||
        (lang === 'bn'
          ? 'আপনার প্রশ্নটি হেল্পলাইনে জমা হয়েছে। আমাদের সহায়তা দল দ্রুত উত্তর দেবে অথবা সরাসরি কল করতে পারেন।'
          : 'Your question has been logged with the helpline. Our support team will follow up shortly, or you can call support directly.');

      await submitHelplineQuery({
        role: 'farmer',
        userName: farmerName,
        question: trimmed,
        answer: reply,
        lang,
      });

      setSelectedId(null);
      setSelectedQuestion(trimmed);
      setSelectedAnswer(reply);
      setQuestionInput('');
      onSpeak(reply);
      void loadHelplineData();
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const displayedQuote = selectedQuestion
    ? selectedQuestion
    : lastTranscript
      ? `“${lastTranscript}”`
      : vs.youSaidQuote;
  const displayedReply = selectedAnswer
    ? selectedAnswer
    : caption || (disputeSubmitted ? vs.disputeDone : vs.replyText);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={listening ? vs.listeningTitle : vs.idleTitle}
        subtitle={vs.subtitle}
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() => onSpeak(displayedReply)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Center Microphone + Sound Wave Bars matching Screenshot 08 */}
        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.micSection}
          onPress={onVoicePress}
        >
          <View style={styles.waveRow}>
            <AnimatedWaveBars active={listening || isSpeaking} color={COLORS.primaryDark} />

            <View style={styles.micRingWrap}>
              <Animated.View
                style={[
                  styles.micOuterRing,
                  listening && styles.micOuterRingActive,
                  { transform: [{ scale: pulseAnim }] },
                ]}
              />
              <View
                style={[
                  styles.micCircle,
                  listening && styles.micCircleListening,
                ]}
              >
                <Mic color={COLORS.white} size={30} strokeWidth={2.2} />
              </View>
            </View>

            <AnimatedWaveBars active={listening || isSpeaking} color={COLORS.primaryDark} />
          </View>

          <Text style={styles.speakPrompt}>
            {listening ? vs.listeningPrompt : vs.speakPrompt}
          </Text>
        </TouchableOpacity>

        {/* Ask Helpline Input */}
        <AnimatedCardEntrance index={0}>
          <View style={styles.askRow}>
            <TextInput
              value={questionInput}
              onChangeText={setQuestionInput}
              placeholder={
                lang === 'bn'
                  ? 'হেল্পলাইনে প্রশ্ন লিখুন...'
                  : 'Type a question for helpline...'
              }
              placeholderTextColor={COLORS.textMuted}
              style={styles.askInput}
              returnKeyType="send"
              onSubmitEditing={() => void handleAskHelpline()}
            />
            <AnimatedPressableScale
              onPress={() => void handleAskHelpline()}
              disabled={submittingQuestion || !questionInput.trim()}
              style={[
                styles.askSendBtn,
                (!questionInput.trim() || submittingQuestion) &&
                  styles.askSendBtnDisabled,
              ]}
            >
              {submittingQuestion ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Send color={COLORS.white} size={17} strokeWidth={2.3} />
              )}
            </AnimatedPressableScale>
          </View>
        </AnimatedCardEntrance>

        {/* You Said Card */}
        <AnimatedCardEntrance index={1} style={styles.youSaidCard}>
          <Text style={styles.youSaidLabel}>{vs.youSaidLabel}</Text>
          <Text style={styles.youSaidQuote}>{displayedQuote}</Text>
        </AnimatedCardEntrance>

        {/* Ankur Reply Card in Soft Sage */}
        <AnimatedCardEntrance index={2} style={styles.replyCard}>
          <View style={styles.replyHeader}>
            <Text style={styles.replyLabel}>{vs.replyLabel}</Text>
            <TouchableOpacity onPress={() => onSpeak(displayedReply)}>
              <Volume2 color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>
          <Text style={styles.replyText}>{displayedReply}</Text>

          {!selectedId && lastActions.length > 0 ? (
            <View style={styles.agentActionsList}>
              {lastActions.map((item) => (
                <View key={item.id} style={styles.agentActionRow}>
                  <CheckCircle2
                    color={COLORS.primaryDark}
                    size={15}
                    strokeWidth={2.4}
                  />
                  <Text style={styles.agentActionText}>{item.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </AnimatedCardEntrance>

        {/* Dispute & Human Support Actions */}
        <AnimatedPressableScale
          style={[
            styles.primaryBtn,
            disputeSubmitted && styles.primaryBtnDone,
          ]}
          onPress={() => {
            setSelectedId(null);
            setSelectedQuestion(null);
            setSelectedAnswer(null);
            onSubmitDispute();
            void submitHelplineQuery({
              role: 'farmer',
              userName: farmerName,
              question:
                lang === 'bn'
                  ? 'ওজন বা মান সংক্রান্ত অভিযোগ জমা দেওয়া হয়েছে'
                  : 'Submitted weight or quality dispute',
              answer: vs.disputeDone,
              lang,
              isDispute: true,
            }).then(() => void loadHelplineData());
            onSpeak(vs.disputeDone);
          }}
        >
          <Check color={COLORS.white} size={18} strokeWidth={2.5} />
          <Text style={styles.primaryBtnText}>
            {disputeSubmitted ? vs.disputeDoneCta : vs.disputeCta}
          </Text>
        </AnimatedPressableScale>

        <AnimatedPressableScale
          style={styles.humanBtn}
          onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
        >
          <Headphones color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
          <Text style={styles.humanBtnText}>{vs.humanCta}</Text>
        </AnimatedPressableScale>

        {/* Fixed FAQ Topics from Supabase */}
        <View style={styles.faqSection}>
          <View style={styles.faqHeaderRow}>
            <Text style={styles.faqTitle}>{vs.faqTitle}</Text>
            {loadingFaq ? (
              <ActivityIndicator size="small" color={COLORS.primaryDark} />
            ) : null}
          </View>
          <View style={styles.faqList}>
            {fixedFaqs.map((faq, idx) => {
              const label = lang === 'bn' ? faq.questionBn : faq.questionEn;
              const answer = lang === 'bn' ? faq.answerBn : faq.answerEn;
              const selected = selectedId === faq.id;
              return (
                <AnimatedCardEntrance key={faq.id} index={idx}>
                  <AnimatedPressableScale
                    style={[styles.faqChip, selected && styles.faqChipSelected]}
                    onPress={() => {
                      setSelectedId(faq.id);
                      setSelectedQuestion(label);
                      setSelectedAnswer(answer);
                      onSpeak(answer);
                    }}
                  >
                    <Text
                      style={[
                        styles.faqChipText,
                        selected && styles.faqChipTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                    <Volume2
                      color={selected ? COLORS.white : COLORS.primaryDark}
                      size={16}
                      strokeWidth={2.2}
                    />
                  </AnimatedPressableScale>
                </AnimatedCardEntrance>
              );
            })}
          </View>
        </View>

        {/* Sampled Previously Asked Questions from Supabase */}
        <View style={styles.faqSection}>
          <View style={styles.faqHeaderRow}>
            <View style={styles.sampledTitleRow}>
              <Sparkles color={COLORS.primaryDark} size={15} strokeWidth={2.2} />
              <Text style={styles.faqTitle}>
                {lang === 'bn'
                  ? 'পূর্বে জিজ্ঞাসিত প্রশ্ন (লাইভ নমুনা)'
                  : 'Previously Asked Questions'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => void loadHelplineData()}
              style={styles.refreshBtn}
            >
              <RefreshCw color={COLORS.primaryDark} size={15} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {pastQuestions.length === 0 ? (
            <View style={styles.emptySampled}>
              <MessageCircleQuestion
                color={COLORS.textMuted}
                size={18}
                strokeWidth={2}
              />
              <Text style={styles.emptySampledText}>
                {lang === 'bn'
                  ? 'এখনও কোনো পূর্ববর্তী প্রশ্ন নেই — উপরের বক্সে আপনার প্রশ্ন লিখুন!'
                  : 'No previous questions yet — ask a question above!'}
              </Text>
            </View>
          ) : (
            <View style={styles.faqList}>
              {pastQuestions.map((item, idx) => {
                const selected = selectedId === item.id;
                return (
                  <AnimatedCardEntrance key={item.id} index={idx}>
                    <AnimatedPressableScale
                      style={[
                        styles.pastChip,
                        selected && styles.faqChipSelected,
                      ]}
                      onPress={() => {
                        setSelectedId(item.id);
                        setSelectedQuestion(item.question);
                        setSelectedAnswer(item.answer);
                        onSpeak(item.answer);
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[
                            styles.faqChipText,
                            selected && styles.faqChipTextSelected,
                          ]}
                        >
                          {item.question}
                        </Text>
                        {item.userName ? (
                          <Text
                            style={[
                              styles.pastMeta,
                              selected && styles.faqChipTextSelected,
                            ]}
                          >
                            {item.userName}
                          </Text>
                        ) : null}
                      </View>
                      <Volume2
                        color={selected ? COLORS.white : COLORS.primaryDark}
                        size={16}
                        strokeWidth={2.2}
                      />
                    </AnimatedPressableScale>
                  </AnimatedCardEntrance>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 14,
  },
  micSection: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  barsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primaryDark,
  },
  micRingWrap: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micOuterRing: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.primarySoft,
  },
  micOuterRingActive: {
    backgroundColor: '#CFE3CB',
  },
  micCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCircleListening: {
    backgroundColor: COLORS.primaryMid,
  },
  speakPrompt: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  youSaidCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    gap: 4,
    ...cardShadow,
  },
  youSaidLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  youSaidQuote: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  replyCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 22,
    padding: 18,
    gap: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  replyText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 22,
  },
  agentActionsList: {
    marginTop: 4,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  agentActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  agentActionText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnDone: {
    backgroundColor: COLORS.primaryMid,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  humanBtn: {
    backgroundColor: COLORS.surface,
    height: 52,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...cardShadow,
  },
  humanBtnText: {
    color: COLORS.primaryDark,
    fontSize: 15,
    fontWeight: '800',
  },
  faqSection: {
    marginTop: 4,
    gap: 8,
  },
  faqTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  faqList: {
    gap: 8,
  },
  faqChip: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...cardShadow,
  },
  faqChipSelected: {
    backgroundColor: COLORS.primaryDark,
  },
  faqChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  faqChipTextSelected: {
    color: COLORS.white,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  askInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE7DF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.text,
    ...cardShadow,
  },
  askSendBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  askSendBtnDisabled: {
    opacity: 0.45,
  },
  faqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sampledTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    ...cardShadow,
  },
  pastChip: {
    backgroundColor: '#F3FAF5',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderColor: '#D6EBDD',
  },
  pastMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  emptySampled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    ...cardShadow,
  },
  emptySampledText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
