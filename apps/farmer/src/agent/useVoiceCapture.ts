import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Language } from '@krishi/shared';

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
};

type SpeechRecognitionErrorEventLike = {
  error?: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type NativeSubscription = {
  remove: () => void;
};

function getWebSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoiceCapture(
  lang: Language,
  onFinalTranscript: (transcript: string) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const nativeSubsRef = useRef<NativeSubscription[]>([]);
  const transcriptRef = useRef('');
  const submittedRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const isSpeechSupported =
    Platform.OS === 'web'
      ? Boolean(getWebSpeechConstructor())
      : Boolean(ExpoSpeechRecognitionModule?.start);

  const clearNativeListeners = useCallback(() => {
    for (const sub of nativeSubsRef.current) {
      try {
        sub.remove();
      } catch {
        // ignore
      }
    }
    nativeSubsRef.current = [];
  }, []);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore stop errors when already inactive
      }
      recognitionRef.current = null;
    }
    if (Platform.OS !== 'web') {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // ignore
      }
      clearNativeListeners();
    }
    setIsListening(false);
  }, [clearNativeListeners]);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (Platform.OS !== 'web') {
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {
          // ignore
        }
        clearNativeListeners();
      }
    };
  }, [clearNativeListeners]);

  const startNativeListening = useCallback(async () => {
    try {
      const perm =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setVoiceError(
          lang === 'bn'
            ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি। সেটিংস থেকে মাইক চালু করুন।'
            : 'Microphone permission denied. Please enable mic access in settings.'
        );
        return;
      }

      clearNativeListeners();
      transcriptRef.current = '';
      submittedRef.current = false;
      setLiveTranscript('');

      nativeSubsRef.current = [
        ExpoSpeechRecognitionModule.addListener('start', () => {
          setIsListening(true);
        }),
        ExpoSpeechRecognitionModule.addListener('result', (event) => {
          const best = event.results?.[0]?.transcript ?? '';
          const combined = best.trim();
          if (combined) {
            transcriptRef.current = combined;
            setLiveTranscript(combined);
          }
          if (event.isFinal && combined && !submittedRef.current) {
            submittedRef.current = true;
            onFinalRef.current(combined);
          }
        }),
        ExpoSpeechRecognitionModule.addListener('error', (event) => {
          setIsListening(false);
          clearNativeListeners();
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setVoiceError(
              lang === 'bn'
                ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি।'
                : 'Microphone permission was denied.'
            );
          } else if (event.error === 'no-speech') {
            setVoiceError(
              lang === 'bn'
                ? 'কোনো কথা শোনা যায়নি। আবার মাইকে চাপ দিয়ে বলুন।'
                : 'No speech detected. Tap the mic and try again.'
            );
          } else if (event.error && event.error !== 'aborted') {
            setVoiceError(
              lang === 'bn'
                ? 'ভয়েস ক্যাপচার করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
                : 'Voice capture failed. Please try again.'
            );
          }
        }),
        ExpoSpeechRecognitionModule.addListener('end', () => {
          setIsListening(false);
          clearNativeListeners();
          if (transcriptRef.current.trim() && !submittedRef.current) {
            submittedRef.current = true;
            onFinalRef.current(transcriptRef.current.trim());
          }
        }),
      ];

      ExpoSpeechRecognitionModule.start({
        lang: lang === 'bn' ? 'bn-BD' : 'en-US',
        interimResults: true,
        continuous: false,
      });
    } catch {
      setIsListening(false);
      clearNativeListeners();
      setVoiceError(
        lang === 'bn'
          ? 'মাইক্রোফোন চালু করা যায়নি। নিচে লিখে নির্দেশ দিন।'
          : 'Could not start microphone. Type your instruction below.'
      );
    }
  }, [clearNativeListeners, lang]);

  const startListening = useCallback(() => {
    setVoiceError(null);

    if (Platform.OS !== 'web') {
      void startNativeListening();
      return true;
    }

    const Ctor = getWebSpeechConstructor();
    if (!Ctor) {
      setVoiceError(
        lang === 'bn'
          ? 'এই ব্রাউজারে সরাসরি মাইক সাপোর্ট নেই। নিচে লিখে নির্দেশ দিন।'
          : 'Live microphone capture is unavailable in this browser. Type your instruction below.'
      );
      return false;
    }

    stopListening();
    transcriptRef.current = '';
    submittedRef.current = false;
    setLiveTranscript('');

    try {
      const rec = new Ctor();
      rec.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const text = item[0]?.transcript ?? '';
          if (item.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        const combined = (finalText || interim).trim();
        transcriptRef.current = combined;
        setLiveTranscript(combined);

        if (finalText.trim() && !submittedRef.current) {
          submittedRef.current = true;
          onFinalRef.current(finalText.trim());
        }
      };

      rec.onerror = (event) => {
        setIsListening(false);
        recognitionRef.current = null;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError(
            lang === 'bn'
              ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি। ব্রাউজারে মাইক চালু করুন অথবা নিচে লিখে নির্দেশ দিন।'
              : 'Microphone permission was denied. Enable mic access or type your instruction below.'
          );
        } else if (event.error === 'no-speech') {
          setVoiceError(
            lang === 'bn'
              ? 'কোনো কথা শোনা যায়নি। আবার মাইকে চাপ দিয়ে বলুন।'
              : 'No speech detected. Tap the mic and try again.'
          );
        } else if (event.error && event.error !== 'aborted') {
          setVoiceError(
            lang === 'bn'
              ? 'ভয়েস ক্যাপচার করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
              : 'Voice capture failed. Please try again.'
          );
        }
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (transcriptRef.current.trim() && !submittedRef.current) {
          submittedRef.current = true;
          onFinalRef.current(transcriptRef.current.trim());
        }
      };

      recognitionRef.current = rec;
      rec.start();
      return true;
    } catch {
      setIsListening(false);
      setVoiceError(
        lang === 'bn'
          ? 'মাইক্রোফোন চালু করা যায়নি। নিচে লিখে নির্দেশ দিন।'
          : 'Could not start microphone. Type your instruction below.'
      );
      return false;
    }
  }, [lang, startNativeListening, stopListening]);

  return {
    isSpeechSupported,
    isListening,
    liveTranscript,
    voiceError,
    startListening,
    stopListening,
    clearVoiceError: () => setVoiceError(null),
  };
}
