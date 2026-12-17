import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Headphones,
  MessageCircleQuestion,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react-native';
import { SUPPORT_PHONE } from '../data/mockData';
import {
  FaqEntry,
  fetchFixedFaqs,
  fetchSampledPastQuestions,
  HelplineQueryRecord,
  matchFaqAnswer,
  submitHelplineQuery,
  subscribeToHelplineUpdates,
} from '../services/helplineService';
import { COLORS, cardShadow } from '../theme';
import { Language, UserRole } from '../types';
import { AnimatedCardEntrance, AnimatedPressableScale } from './AnimatedPrimitives';

type HelplineFaqModalProps = {
  visible: boolean;
  role: UserRole;
  lang: Language;
  userName?: string;
  onClose: () => void;
  onSpeak?: (text: string) => void;
};

export function HelplineFaqModal({
  visible,
  role,
  lang,
  userName,
  onClose,
  onSpeak,
}: HelplineFaqModalProps) {
  const [fixedFaqs, setFixedFaqs] = useState<FaqEntry[]>([]);
  const [pastQuestions, setPastQuestions] = useState<HelplineQueryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<string>('');
  const [selectedAnswer, setSelectedAnswer] = useState<string>('');
  const [questionInput, setQuestionInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [slideAnim] = useState(() => new Animated.Value(36));
  const [fadeAnim] = useState(() => new Animated.Value(0));

  const loadData = useCallback(async () => {
    const [faqs, sampled] = await Promise.all([
      fetchFixedFaqs(role),
      fetchSampledPastQuestions(role, 5),
    ]);
    setFixedFaqs(faqs);
    setPastQuestions(sampled);
    setLoading(false);
  }, [role]);

  useEffect(() => {
    if (!visible) return;
    slideAnim.setValue(36);
    fadeAnim.setValue(0);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        damping: 20,
        stiffness: 200,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start();

    let active = true;
    Promise.all([fetchFixedFaqs(role), fetchSampledPastQuestions(role, 5)])
      .then(([faqs, sampled]) => {
        if (!active) return;
        setFixedFaqs(faqs);
        setPastQuestions(sampled);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsub = subscribeToHelplineUpdates(role, () => {
      void loadData();
    });
    return () => {
      active = false;
      unsub();
    };
  }, [fadeAnim, loadData, role, slideAnim, visible]);

  const handleAskQuestion = async () => {
    const trimmed = questionInput.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const matched = matchFaqAnswer(trimmed, fixedFaqs, lang);
      const reply =
        matched ||
        (lang === 'bn'
          ? 'আপনার প্রশ্নটি হেল্পলাইনে জমা হয়েছে। আমাদের সহায়তা দল দ্রুত উত্তর দেবে অথবা সরাসরি কল করতে পারেন।'
          : 'Your question has been logged with the helpline. Our support team will follow up shortly, or you can call support directly.');

      await submitHelplineQuery({
        role,
        userName,
        question: trimmed,
        answer: reply,
        lang,
      });

      setSelectedQuestion(trimmed);
      setSelectedAnswer(reply);
      setQuestionInput('');
      onSpeak?.(reply);
      void loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const title = lang === 'bn' ? 'হেল্পলাইন ও সাধারণ প্রশ্ন' : 'Helpline & FAQ';
  const fixedTitle = lang === 'bn' ? 'নির্ধারিত প্রশ্নাবলি' : 'Fixed Questions';
  const sampledTitle =
    lang === 'bn' ? 'পূর্বে জিজ্ঞাসিত প্রশ্ন (লাইভ নমুনা)' : 'Previously Asked Questions';
  const askPlaceholder =
    lang === 'bn' ? 'আপনার প্রশ্ন লিখুন...' : 'Type your question for helpline...';

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <Animated.View
          style={[
            styles.sheet,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Headphones color={COLORS.primaryDark} size={20} strokeWidth={2.3} />
              <Text style={styles.headerTitle}>{title}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X color={COLORS.text} size={18} strokeWidth={2.3} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Ask Helpline Input */}
            <View style={styles.askRow}>
              <TextInput
                value={questionInput}
                onChangeText={setQuestionInput}
                placeholder={askPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                returnKeyType="send"
                onSubmitEditing={() => void handleAskQuestion()}
              />
              <AnimatedPressableScale
                onPress={() => void handleAskQuestion()}
                disabled={submitting || !questionInput.trim()}
                style={[
                  styles.sendBtn,
                  (!questionInput.trim() || submitting) && styles.sendBtnDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Send color={COLORS.white} size={16} strokeWidth={2.3} />
                )}
              </AnimatedPressableScale>
            </View>

            {/* Active Answer Box */}
            {selectedAnswer ? (
              <AnimatedCardEntrance index={0} style={styles.answerCard}>
                <View style={styles.answerHeader}>
                  <Text style={styles.answerQuestion}>{selectedQuestion}</Text>
                  {onSpeak ? (
                    <TouchableOpacity onPress={() => onSpeak(selectedAnswer)}>
                      <Volume2 color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <Text style={styles.answerText}>{selectedAnswer}</Text>
              </AnimatedCardEntrance>
            ) : null}

            {/* Fixed FAQs */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{fixedTitle}</Text>
              {loading ? <ActivityIndicator size="small" color={COLORS.primary} /> : null}
            </View>
            {fixedFaqs.map((faq, idx) => {
              const q = lang === 'bn' ? faq.questionBn : faq.questionEn;
              const a = lang === 'bn' ? faq.answerBn : faq.answerEn;
              const active = selectedQuestion === q;
              return (
                <AnimatedCardEntrance key={faq.id} index={idx}>
                  <AnimatedPressableScale
                    style={[styles.faqChip, active && styles.faqChipActive]}
                    onPress={() => {
                      setSelectedQuestion(q);
                      setSelectedAnswer(a);
                      onSpeak?.(a);
                    }}
                  >
                    <Text style={[styles.faqText, active && styles.faqTextActive]}>
                      {q}
                    </Text>
                    <Volume2
                      color={active ? COLORS.white : COLORS.primaryDark}
                      size={16}
                      strokeWidth={2.2}
                    />
                  </AnimatedPressableScale>
                </AnimatedCardEntrance>
              );
            })}

            {/* Previously Asked Questions Sampled from Supabase */}
            <View style={[styles.sectionHeader, { marginTop: 8 }]}>
              <View style={styles.sampledTitleRow}>
                <Sparkles color={COLORS.primaryDark} size={15} strokeWidth={2.2} />
                <Text style={styles.sectionTitle}>{sampledTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => void loadData()}
                style={styles.refreshBtn}
                accessibilityLabel="Refresh sampled questions"
              >
                <RefreshCw color={COLORS.primaryDark} size={14} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            {pastQuestions.length === 0 ? (
              <View style={styles.emptySampled}>
                <MessageCircleQuestion color={COLORS.textMuted} size={18} strokeWidth={2} />
                <Text style={styles.emptySampledText}>
                  {lang === 'bn'
                    ? 'কোনো পূর্ববর্তী প্রশ্ন নেই — উপরের বক্সে আপনার প্রথম প্রশ্নটি জিজ্ঞাসা করুন!'
                    : 'No previous questions yet — ask the first question above!'}
                </Text>
              </View>
            ) : (
              pastQuestions.map((item, idx) => {
                const active = selectedQuestion === item.question;
                return (
                  <AnimatedCardEntrance key={item.id} index={idx}>
                    <AnimatedPressableScale
                      style={[styles.pastChip, active && styles.faqChipActive]}
                      onPress={() => {
                        setSelectedQuestion(item.question);
                        setSelectedAnswer(item.answer);
                        onSpeak?.(item.answer);
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.faqText, active && styles.faqTextActive]}>
                          {item.question}
                        </Text>
                        {item.userName ? (
                          <Text style={[styles.pastMeta, active && styles.faqTextActive]}>
                            {item.userName}
                          </Text>
                        ) : null}
                      </View>
                      <Volume2
                        color={active ? COLORS.white : COLORS.primaryDark}
                        size={15}
                        strokeWidth={2.2}
                      />
                    </AnimatedPressableScale>
                  </AnimatedCardEntrance>
                );
              })
            )}

            {/* Direct Call Support */}
            <AnimatedPressableScale
              style={styles.callBtn}
              onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`)}
            >
              <Headphones color={COLORS.white} size={17} strokeWidth={2.3} />
              <Text style={styles.callBtnText}>
                {lang === 'bn' ? 'সরাসরি হেল্পলাইনে কল করুন' : 'Call Support Helpline'}
              </Text>
            </AnimatedPressableScale>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 31, 20, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '86%',
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
    ...cardShadow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 10,
    paddingBottom: 16,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  answerCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  answerQuestion: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  answerText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.text,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sampledTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  refreshBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
  },
  faqChip: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pastChip: {
    backgroundColor: '#F5FAF6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6EBDD',
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  faqText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  faqTextActive: {
    color: COLORS.white,
  },
  pastMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  emptySampled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
  },
  emptySampledText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  callBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  callBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },
});
