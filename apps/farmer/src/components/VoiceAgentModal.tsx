import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react-native';
import { cardShadow, COLORS, Language } from '@krishi/shared';
import { isGeminiConfigured } from '../agent/farmerAgentPlanner';
import { AgentTurn } from '../agent/types';

type VoiceAgentModalProps = {
  visible: boolean;
  lang: Language;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  liveTranscript: string;
  voiceError: string | null;
  history: AgentTurn[];
  onClose: () => void;
  onToggleListening: () => void;
  onSubmitCommand: (text: string) => void;
  onSpeak: (text: string) => void;
};

const QUICK_COMMANDS: Record<Language, { label: string; command: string }[]> = {
  bn: [
    { label: '৫০ কেজি আলু বিক্রি করো', command: '৫০ কেজি আলু বিক্রি লিস্ট করো' },
    { label: 'সব অর্ডার গ্রহণ করো', command: 'সব অর্ডার গ্রহণ করো' },
    { label: 'ক্রেট রেডি করেছি', command: 'ক্রেট প্যাক করে রেডি করেছি' },
    { label: 'হস্তান্তর সম্পন্ন করো', command: 'ড্রাইভারের কাছে হস্তান্তর সম্পন্ন করো' },
    { label: 'আজকের বাজার দর বলো', command: 'আজকের বাজার দর বলো' },
    { label: 'সাপ্তাহিক আয় দেখাও', command: 'সাপ্তাহিক আয় ও লাভ দেখাও' },
    { label: 'টাকা কাটার অভিযোগ দাও', command: 'টাকা কাটার অভিযোগ জমা দাও' },
    { label: 'আজকের অবস্থা বলো', command: 'আমার আজকের অবস্থা ও পরের কাজ বলো' },
  ],
  en: [
    { label: 'List 50 kg potatoes', command: 'List 50 kg potatoes' },
    { label: 'Accept all orders', command: 'Accept all orders' },
    { label: 'Mark crates ready', command: 'Mark crates ready for pickup' },
    { label: 'Complete handover', command: 'Complete handover to driver' },
    { label: 'Read market rates', command: 'Read today market rates' },
    { label: 'Show weekly profit', command: 'Show my weekly profit' },
    { label: 'Submit dispute', command: 'Submit payment deduction dispute' },
    { label: 'Daily summary', command: 'Give me my daily status summary' },
  ],
};

const COPY = {
  bn: {
    title: 'অঙ্কুর ভয়েস এআই এজেন্ট',
    geminiBadge: 'Gemini AI সক্রিয়',
    localBadge: 'স্মার্ট ভয়েস এজেন্ট',
    subtitle: 'মুখে বলুন — ফসল লিস্ট, অর্ডার, প্যাকিং, হস্তান্তর, টাকা বা কল সব নিজেই করে দেবে',
    listening: 'শুনছি... এখন নির্দেশ দিন',
    processing: 'কাজ সম্পন্ন করা হচ্ছে...',
    idlePrompt: 'মাইকে চাপ দিয়ে কথা বলুন',
    liveLabel: 'আপনি বলছেন:',
    youSaid: 'আপনার নির্দেশ',
    agentReplied: 'এআই এজেন্টের উত্তর',
    actionsDone: 'সম্পন্ন কাজসমূহ',
    quickTitle: 'দ্রুত ভয়েস নির্দেশ উদাহরণ',
    placeholder: 'অথবা এখানে নির্দেশ লিখুন...',
    emptyTitle: 'কী করতে চান মুখে বলুন',
    emptySub:
      'যেমন: "৮০ কেজি টমেটো ৪৫ টাকা দরে লিস্ট করো" অথবা "নতুন অর্ডার গ্রহণ করো এবং ক্রেট রেডি করো"',
  },
  en: {
    title: 'Ankur Voice AI Agent',
    geminiBadge: 'Gemini AI Active',
    localBadge: 'Smart Voice Agent',
    subtitle: 'Speak any instruction — list crops, manage orders, pack, handover, check money, or call',
    listening: 'Listening... speak your instruction',
    processing: 'Executing your actions...',
    idlePrompt: 'Tap the mic and speak',
    liveLabel: 'Hearing:',
    youSaid: 'Your instruction',
    agentReplied: 'AI Agent reply',
    actionsDone: 'Actions executed',
    quickTitle: 'Try a voice instruction',
    placeholder: 'Or type / dictate an instruction...',
    emptyTitle: 'Speak any activity hands-free',
    emptySub:
      'Example: "List 80 kg tomatoes at 45 taka" or "Accept the new order and mark crates ready"',
  },
} as const;

export function VoiceAgentModal({
  visible,
  lang,
  isListening,
  isProcessing,
  isSpeaking,
  liveTranscript,
  voiceError,
  history,
  onClose,
  onToggleListening,
  onSubmitCommand,
  onSpeak,
}: VoiceAgentModalProps) {
  const c = COPY[lang];
  const geminiEnabled = isGeminiConfigured();
  const [draftText, setDraftText] = useState('');
  const [pulseAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!isListening) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 480,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 480,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, pulseAnim]);

  const handleSend = () => {
    const trimmed = draftText.trim();
    if (!trimmed || isProcessing) return;
    setDraftText('');
    onSubmitCommand(trimmed);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity
          style={styles.backdropDismiss}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleCol}>
              <View style={styles.badgeRow}>
                <View style={styles.aiBadge}>
                  <Sparkles color={COLORS.primaryDark} size={13} strokeWidth={2.4} />
                  <Text style={styles.aiBadgeText}>
                    {geminiEnabled ? c.geminiBadge : c.localBadge}
                  </Text>
                </View>
              </View>
              <Text style={styles.title}>{c.title}</Text>
              <Text style={styles.subtitle}>{c.subtitle}</Text>
            </View>

            <TouchableOpacity
              accessibilityLabel="Close AI agent"
              activeOpacity={0.8}
              style={styles.closeBtn}
              onPress={onClose}
            >
              <X color={COLORS.textSecondary} size={19} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Central Pulsing Mic Control */}
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.micZone}
              onPress={onToggleListening}
              disabled={isProcessing}
            >
              <View style={styles.micWrap}>
                <Animated.View
                  style={[
                    styles.micRing,
                    isListening && styles.micRingActive,
                    { transform: [{ scale: pulseAnim }] },
                  ]}
                />
                <View
                  style={[
                    styles.micBtn,
                    isListening && styles.micBtnListening,
                  ]}
                >
                  {isProcessing ? (
                    <ActivityIndicator color={COLORS.white} size="small" />
                  ) : isListening ? (
                    <MicOff color={COLORS.white} size={28} strokeWidth={2.3} />
                  ) : (
                    <Mic color={COLORS.white} size={28} strokeWidth={2.3} />
                  )}
                </View>
              </View>

              <Text style={styles.micStatus}>
                {isProcessing
                  ? c.processing
                  : isListening
                    ? c.listening
                    : c.idlePrompt}
              </Text>

              {liveTranscript ? (
                <View style={styles.liveBox}>
                  <Text style={styles.liveLabel}>{c.liveLabel}</Text>
                  <Text style={styles.liveText}>{liveTranscript}</Text>
                </View>
              ) : null}

              {voiceError ? (
                <Text style={styles.errorText}>{voiceError}</Text>
              ) : null}
            </TouchableOpacity>

            {/* Conversation & Executed Actions */}
            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{c.emptyTitle}</Text>
                <Text style={styles.emptySub}>{c.emptySub}</Text>
              </View>
            ) : (
              history.slice(0, 4).map((turn) => (
                <View key={turn.id} style={styles.turnCard}>
                  <View style={styles.userBubble}>
                    <Text style={styles.bubbleMeta}>{c.youSaid}</Text>
                    <Text style={styles.userText}>“{turn.transcript}”</Text>
                  </View>

                  <View style={styles.replyBubble}>
                    <View style={styles.replyHeader}>
                      <Text style={styles.replyMeta}>{c.agentReplied}</Text>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => onSpeak(turn.reply)}
                      >
                        <Volume2
                          color={isSpeaking ? COLORS.primaryBright : COLORS.primaryDark}
                          size={17}
                          strokeWidth={2.3}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.replyText}>{turn.reply}</Text>

                    {turn.actions.length > 0 ? (
                      <View style={styles.actionsBox}>
                        <Text style={styles.actionsHeading}>{c.actionsDone}</Text>
                        {turn.actions.map((act) => (
                          <View key={act.id} style={styles.actionRow}>
                            <CheckCircle2
                              color={COLORS.primaryDark}
                              size={15}
                              strokeWidth={2.4}
                            />
                            <Text style={styles.actionLabel}>{act.label}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              ))
            )}

            {/* Quick Voice Command Chips */}
            <View style={styles.quickSection}>
              <Text style={styles.quickTitle}>{c.quickTitle}</Text>
              <View style={styles.chipGrid}>
                {QUICK_COMMANDS[lang].map((item) => (
                  <TouchableOpacity
                    key={item.command}
                    activeOpacity={0.82}
                    style={styles.quickChip}
                    disabled={isProcessing}
                    onPress={() => onSubmitCommand(item.command)}
                  >
                    <Text style={styles.quickChipText}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Bottom Dictation / Text Command Input */}
          <View style={styles.inputBar}>
            <TextInput
              style={styles.textInput}
              value={draftText}
              onChangeText={setDraftText}
              placeholder={c.placeholder}
              placeholderTextColor={COLORS.textMuted}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              editable={!isProcessing}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.sendBtn,
                (!draftText.trim() || isProcessing) && styles.sendBtnDisabled,
              ]}
              disabled={!draftText.trim() || isProcessing}
              onPress={handleSend}
            >
              <Send color={COLORS.white} size={17} strokeWidth={2.3} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 29, 18, 0.5)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '86%',
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 14,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 10,
  },
  headerTitleCol: {
    flex: 1,
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  aiBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 12,
  },
  micZone: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 14,
    gap: 10,
    ...cardShadow,
  },
  micWrap: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micRing: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primarySoft,
  },
  micRingActive: {
    backgroundColor: '#C4DFBF',
  },
  micBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnListening: {
    backgroundColor: '#C53B24',
  },
  micStatus: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  liveBox: {
    width: '100%',
    backgroundColor: COLORS.primaryTint,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  liveLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  liveText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.peachText,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 18,
    padding: 14,
    gap: 4,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  emptySub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  turnCard: {
    gap: 8,
  },
  userBubble: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 2,
  },
  bubbleMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  userText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  replyBubble: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 18,
    padding: 13,
    gap: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyMeta: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  replyText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 20,
  },
  actionsBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  actionsHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionLabel: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  quickSection: {
    gap: 8,
  },
  quickTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  textInput: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
