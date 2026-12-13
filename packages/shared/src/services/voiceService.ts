import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { Language } from '../types';

type WebSpeechRecognitionEvent = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
};

type WebSpeechRecognitionErrorEvent = {
  error: string;
};

type WebSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((event: WebSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => WebSpeechRecognition;
  webkitSpeechRecognition?: new () => WebSpeechRecognition;
};

type WebAudioLike = {
  playbackRate: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play: () => Promise<void>;
  pause: () => void;
  src: string;
};

type AudioWindow = Window & {
  Audio?: new (src?: string) => WebAudioLike;
};

let activeRecognition: WebSpeechRecognition | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let activeAudio: WebAudioLike | null = null;
let audioSessionId = 0;

function loadWebVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadWebVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadWebVoices();
  };
}

function hasBengaliScript(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function pickBestVoice(lang: Language): SpeechSynthesisVoice | null {
  const voices = loadWebVoices();
  if (voices.length === 0) return null;

  if (lang === 'bn') {
    const exactBd = voices.find((v) =>
      v.lang.toLowerCase().startsWith('bn-bd')
    );
    if (exactBd) return exactBd;

    const anyBn = voices.find((v) => {
      const code = v.lang.toLowerCase();
      const name = v.name.toLowerCase();
      return (
        code.startsWith('bn') ||
        name.includes('bengali') ||
        name.includes('bangla')
      );
    });
    return anyBn ?? null;
  }

  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    null
  );
}

function splitSpeechChunks(text: string, maxLen = 160): string[] {
  const parts = text
    .split(/(?<=[।.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const part of parts) {
    if (part.length <= maxLen) {
      chunks.push(part);
      continue;
    }
    let remaining = part;
    while (remaining.length > maxLen) {
      let cut = remaining.lastIndexOf(' ', maxLen);
      if (cut < 40) cut = maxLen;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
  }
  return chunks.length > 0 ? chunks : [text];
}

function speakViaWebSynthesis(
  clean: string,
  resolvedLang: Language,
  bestVoice: SpeechSynthesisVoice | null,
  callbacks?: {
    onDone?: () => void;
    onError?: () => void;
  }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = resolvedLang === 'bn' ? 'bn-BD' : 'en-US';
    utterance.rate = resolvedLang === 'bn' ? 0.94 : 0.98;
    utterance.pitch = 1.02;

    if (bestVoice) {
      utterance.voice = bestVoice;
    }

    let finished = false;
    const finish = (isErr = false) => {
      if (finished) return;
      finished = true;
      if (isErr) callbacks?.onError?.();
      else callbacks?.onDone?.();
    };

    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

function playWebBengaliTtsChunks(
  clean: string,
  session: number,
  callbacks?: {
    onDone?: () => void;
    onError?: () => void;
  }
): boolean {
  const win = typeof window !== 'undefined' ? (window as AudioWindow) : undefined;
  if (!win?.Audio) return false;

  const chunks = splitSpeechChunks(clean, 160);
  let idx = 0;

  const playNext = () => {
    if (session !== audioSessionId) return;
    if (idx >= chunks.length) {
      activeAudio = null;
      callbacks?.onDone?.();
      return;
    }

    const chunk = chunks[idx];
    idx += 1;
    const url =
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=bn&q=` +
      encodeURIComponent(chunk);

    const audio = new win.Audio!(url);
    audio.playbackRate = 0.96;
    activeAudio = audio;

    audio.onended = () => {
      if (session !== audioSessionId) return;
      playNext();
    };
    audio.onerror = () => {
      if (session !== audioSessionId) return;
      activeAudio = null;
      // Fallback to speechSynthesis if network/audio fails
      if (!speakViaWebSynthesis(clean, 'bn', pickBestVoice('bn'), callbacks)) {
        callbacks?.onError?.();
      }
    };

    audio.play().catch(() => {
      if (session !== audioSessionId) return;
      activeAudio = null;
      if (!speakViaWebSynthesis(clean, 'bn', pickBestVoice('bn'), callbacks)) {
        callbacks?.onError?.();
      }
    });
  };

  playNext();
  return true;
}

export function stopSpeaking(): void {
  audioSessionId += 1;
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    window.speechSynthesis.cancel();
  }
  Speech.stop();
}

export function speakText(
  text: string,
  lang: Language,
  callbacks?: {
    onStart?: () => void;
    onDone?: () => void;
    onError?: () => void;
  }
): void {
  const clean = text.trim();
  if (!clean) {
    callbacks?.onDone?.();
    return;
  }

  stopSpeaking();
  const currentSession = audioSessionId;
  const resolvedLang: Language = hasBengaliScript(clean) ? 'bn' : lang;
  callbacks?.onStart?.();

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const bestVoice = pickBestVoice(resolvedLang);

    // If Bengali is requested on Web and the browser has no local Bengali voice,
    // use Bengali audio TTS so it actually speaks Bengali instead of falling back to an English voice.
    if (resolvedLang === 'bn' && !bestVoice) {
      if (playWebBengaliTtsChunks(clean, currentSession, callbacks)) {
        return;
      }
    }

    if (speakViaWebSynthesis(clean, resolvedLang, bestVoice, callbacks)) {
      return;
    }
  }

  Speech.speak(clean, {
    language: resolvedLang === 'bn' ? 'bn-BD' : 'en-US',
    rate: resolvedLang === 'bn' ? 0.94 : 0.96,
    pitch: 1.0,
    onDone: callbacks?.onDone,
    onStopped: callbacks?.onDone,
    onError: callbacks?.onError,
  });
}

export function isSttSupported(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }
  const win = window as SpeechWindow;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function stopListening(): void {
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // Ignore if already stopped
    }
    activeRecognition = null;
  }
}

export function startListening(
  lang: Language,
  handlers: {
    onInterim?: (transcript: string) => void;
    onResult: (transcript: string) => void;
    onError: (message: string) => void;
    onEnd?: () => void;
  }
): boolean {
  stopListening();
  stopSpeaking();

  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    handlers.onError(
      lang === 'bn'
        ? 'এই ডিভাইসে সরাসরি ভয়েস ইনপুট সাপোর্ট করে না।'
        : 'Speech recognition is only supported in web browsers.'
    );
    handlers.onEnd?.();
    return false;
  }

  const win = window as SpeechWindow;
  const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!RecognitionCtor) {
    handlers.onError(
      lang === 'bn'
        ? 'এই ব্রাউজারে বাংলা ভয়েস ইনপুট সাপোর্ট করে না। অনুগ্রহ করে Chrome ব্যবহার করুন।'
        : 'Speech recognition is not supported in this browser. Please use Chrome.'
    );
    handlers.onEnd?.();
    return false;
  }

  try {
    const recognition = new RecognitionCtor();
    recognition.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript ?? '';
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      const combined = (finalTranscript || interim).trim();
      if (combined && !finalTranscript) {
        handlers.onInterim?.(combined);
      }
      if (finalTranscript.trim()) {
        handlers.onResult(finalTranscript.trim());
      }
    };

    recognition.onerror = (event) => {
      const msg =
        event.error === 'not-allowed'
          ? lang === 'bn'
            ? 'মাইক্রোফোন ব্যবহারের অনুমতি দিন।'
            : 'Please allow microphone permission.'
          : event.error === 'no-speech'
            ? lang === 'bn'
              ? 'কোনো কথা শোনা যায়নি, আবার চেষ্টা করুন।'
              : 'No speech detected. Please try again.'
            : lang === 'bn'
              ? 'ভয়েস বুঝতে সমস্যা হয়েছে, আবার বলুন।'
              : 'Could not recognize speech. Please try again.';
      handlers.onError(msg);
    };

    recognition.onend = () => {
      if (activeRecognition === recognition) {
        activeRecognition = null;
      }
      handlers.onEnd?.();
    };

    activeRecognition = recognition;
    recognition.start();
    return true;
  } catch {
    handlers.onError(
      lang === 'bn'
        ? 'মাইক্রোফোন চালু করা যায়নি।'
        : 'Could not start microphone.'
    );
    handlers.onEnd?.();
    return false;
  }
}
