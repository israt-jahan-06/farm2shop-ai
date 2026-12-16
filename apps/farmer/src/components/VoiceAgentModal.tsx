import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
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
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react-native';
import { COLORS, Language } from '@krishi/shared';
import { AgentTurn, PendingConfirmation } from '../agent/types';

type VoiceAgentModalProps = {
  visible: boolean;
  lang: Language;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  liveTranscript: string;
  voiceError: string | null;
  history: AgentTurn[];
  pendingConfirmation?: PendingConfirmation | null;
  awaitingFollowUp?: boolean;
  onClose: () => void;
  onToggleListening: () => void;
  onSubmitCommand: (text: string) => void;
  onConfirmPending?: () => void;
  onCancelPending?: () => void;
  onSpeak: (text: string) => void;
};

const QUICK_EXAMPLES: Record<Language, { label: string; command: string }[]> = {
  bn: [
    { label: '৫০ কেজি আলু ৪০৳ বিক্রি', command: '৫০ কেজি আলু ৪০ টাকা দরে বিক্রি করো' },
    { label: 'অর্ডার গ্রহণ ও প্রস্তুত', command: 'নতুন অর্ডার গ্রহণ করে ক্রেট প্রস্তুত করো' },
    { label: 'হস্তান্তর সম্পন্ন করো', command: 'ড্রাইভারের কাছে হস্তান্তর সম্পন্ন করো' },
  ],
  en: [
    { label: 'Sell 50 kg potato @ ৳40', command: 'Sell 50 kg potato at 40 taka' },
    { label: 'Accept & prepare order', command: 'Accept the order and mark crates ready' },
    { label: 'Complete handover', command: 'Complete handover to driver' },
  ],
};

const COPY = {
  bn: {
    listening: 'শুনছি... এখন বলুন',
    processing: 'কাজ করা হচ্ছে...',
    placeholder: 'বলুন বা লিখুন (যেমন: ৫০ কেজি আলু বিক্রি)...',
    followUpPlaceholder: 'প্রশ্নের উত্তর বলুন বা লিখুন...',
    confirmBtn: 'হ্যাঁ, নিশ্চিত',
    cancelBtn: 'বাতিল',
  },
  en: {
    listening: 'Listening... speak now',
    processing: 'Running action...',
    placeholder: 'Speak or type (e.g. Sell 50 kg potato)...',
    followUpPlaceholder: 'Answer by voice or text...',
    confirmBtn: 'Confirm',
    cancelBtn: 'Cancel',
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
  pendingConfirmation = null,
  awaitingFollowUp = false,
  onClose,
  onToggleListening,
  onSubmitCommand,
  onConfirmPending,
  onCancelPending,
  onSpeak,
}: VoiceAgentModalProps) {
  const c = COPY[lang];
  const [draftText, setDraftText] = useState('');
  const [showTips, setShowTips] = useState(false);
  const [pulseAnim] = useState(() => new Animated.Value(1));

  const latestTurn = history[0];

  useEffect(() => {
    if (!isListening) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 460,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 460,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, pulseAnim]);

  if (!visible) return null;

  const handleSend = () => {
    const trimmed = draftText.trim();
    if (!trimmed || isProcessing) return;
    setDraftText('');
    setShowTips(false);
    onSubmitCommand(trimmed);
  };

  const hasStatusStrip = Boolean(
    isListening || isProcessing || liveTranscript || voiceError || latestTurn
  );

  return (
    <View style={styles.dockWrap}>
      {/* Live Status / Reply Strip (stays compact so screen above remains visible) */}
      {hasStatusStrip ? (
        <View style={styles.statusStrip}>
          {voiceError ? (
            <Text style={styles.errorText} numberOfLines={2}>
              {voiceError}
            </Text>
          ) : isListening || isProcessing ? (
            <View style={styles.turnStrip}>
              <View style={styles.liveRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveStatusText} numberOfLines={2}>
                  {isProcessing
                    ? c.processing
                    : liveTranscript
                      ? `“${liveTranscript}”`
                      : c.listening}
                </Text>
              </View>
              {pendingConfirmation ? (
                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.confirmBtn}
                    disabled={isProcessing}
                    onPress={onConfirmPending}
                  >
                    <Check color={COLORS.white} size={14} strokeWidth={2.5} />
                    <Text style={styles.confirmBtnText}>{c.confirmBtn}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.cancelBtn}
                    disabled={isProcessing}
                    onPress={onCancelPending}
                  >
                    <X color={COLORS.textSecondary} size={14} strokeWidth={2.4} />
                    <Text style={styles.cancelBtnText}>{c.cancelBtn}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : latestTurn ? (
            <View style={styles.turnStrip}>
              <View style={styles.replyRow}>
                <Text
                  style={styles.replyText}
                  numberOfLines={pendingConfirmation || awaitingFollowUp ? 3 : 2}
                >
                  {pendingConfirmation ? pendingConfirmation.summary : latestTurn.reply}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.speakBtn}
                  onPress={() =>
                    onSpeak(
                      pendingConfirmation
                        ? pendingConfirmation.summary
                        : latestTurn.reply
                    )
                  }
                >
                  <Volume2
                    color={isSpeaking ? COLORS.primaryBright : COLORS.primaryDark}
                    size={16}
                    strokeWidth={2.3}
                  />
                </TouchableOpacity>
              </View>

              {pendingConfirmation ? (
                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.confirmBtn}
                    disabled={isProcessing}
                    onPress={onConfirmPending}
                  >
                    <Check color={COLORS.white} size={14} strokeWidth={2.5} />
                    <Text style={styles.confirmBtnText}>{c.confirmBtn}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.cancelBtn}
                    disabled={isProcessing}
                    onPress={onCancelPending}
                  >
                    <X color={COLORS.textSecondary} size={14} strokeWidth={2.4} />
                    <Text style={styles.cancelBtnText}>{c.cancelBtn}</Text>
                  </TouchableOpacity>
                </View>
              ) : latestTurn.actions.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.actionChipsRow}
                >
                  {latestTurn.actions.map((act) => (
                    <View key={act.id} style={styles.actionPill}>
                      <CheckCircle2
                        color={COLORS.primaryDark}
                        size={12}
                        strokeWidth={2.5}
                      />
                      <Text style={styles.actionPillText}>{act.label}</Text>
                    </View>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Optional Single-Line Quick Examples */}
      {!pendingConfirmation &&
      !awaitingFollowUp &&
      (showTips || (!hasStatusStrip && history.length === 0)) ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickRow}
        >
          {QUICK_EXAMPLES[lang].map((item) => (
            <TouchableOpacity
              key={item.command}
              activeOpacity={0.82}
              style={styles.quickChip}
              disabled={isProcessing}
              onPress={() => {
                setShowTips(false);
                onSubmitCommand(item.command);
              }}
            >
              <Text style={styles.quickChipText}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      {/* Minimal Docked Control Bar */}
      <View style={styles.controlBar}>
        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.micWrap}
          disabled={isProcessing}
          onPress={onToggleListening}
        >
          <Animated.View
            style={[
              styles.micPulse,
              isListening && styles.micPulseActive,
              { transform: [{ scale: pulseAnim }] },
            ]}
          />
          <View style={[styles.micBtn, isListening && styles.micBtnListening]}>
            {isProcessing ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : isListening ? (
              <MicOff color={COLORS.white} size={18} strokeWidth={2.3} />
            ) : (
              <Mic color={COLORS.white} size={18} strokeWidth={2.3} />
            )}
          </View>
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={draftText}
          onChangeText={setDraftText}
          placeholder={awaitingFollowUp || pendingConfirmation ? c.followUpPlaceholder : c.placeholder}
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          editable={!isProcessing}
        />

        {draftText.trim() ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.iconActionBtn}
            disabled={isProcessing}
            onPress={handleSend}
          >
            <Send color={COLORS.white} size={15} strokeWidth={2.3} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.iconMutedBtn, showTips && styles.iconMutedBtnActive]}
            onPress={() => setShowTips((v) => !v)}
          >
            <Sparkles color={COLORS.primaryDark} size={15} strokeWidth={2.3} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          accessibilityLabel="Close voice bar"
          activeOpacity={0.8}
          style={styles.closeBtn}
          onPress={onClose}
        >
          <X color={COLORS.textSecondary} size={16} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dockWrap: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  statusStrip: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
  },
  liveStatusText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
  },
  turnStrip: {
    gap: 6,
  },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  replyText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 17,
  },
  speakBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  confirmBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickChip: {
    backgroundColor: COLORS.surfaceWarm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  micWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micPulse: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(22, 101, 52, 0.14)',
  },
  micPulseActive: {
    backgroundColor: 'rgba(220, 38, 38, 0.2)',
  },
  micBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnListening: {
    backgroundColor: COLORS.danger,
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 13,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.text,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconMutedBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconMutedBtnActive: {
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
