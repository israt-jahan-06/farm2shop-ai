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
let nativeSubs: { remove: () => void }[] = [];
let cachedVoices: SpeechSynthesisVoice[] = [];

type NativeSpeechRecognitionLike = {
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  start: (opts: { lang: string; interimResults: boolean; continuous: boolean }) => void;
  stop: () => void;
  addListener: (
    event: 'result' | 'error' | 'end',
    cb: (ev: {
      results?: { transcript?: string }[];
      isFinal?: boolean;
      error?: string;
    }) => void
  ) => { remove: () => void };
};

function getNativeSpeechModule(): NativeSpeechRecognitionLike | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: NativeSpeechRecognitionLike;
    };
    return mod.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}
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

function ensureVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
  const current = loadWebVoices();
  if (current.length > 0) {
    return Promise.resolve(current);
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(loadWebVoices());
    };

    const prevHandler = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = (ev) => {
      if (typeof prevHandler === 'function') {
        prevHandler.call(window.speechSynthesis, ev);
      }
      finish();
    };

    setTimeout(finish, 250);
  });
}

function ensureNoReferrerMeta(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('ankur-no-referrer-meta')) return;
  try {
    const meta = document.createElement('meta');
    meta.id = 'ankur-no-referrer-meta';
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
  } catch {
    // Ignore if head cannot be modified
  }
}

function hasBengaliScript(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function toBengaliDigits(text: string): string {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return text.replace(/\d/g, (d) => bn[Number(d)] ?? d);
}

function pickBestVoice(
  lang: Language,
  voices: SpeechSynthesisVoice[] = loadWebVoices()
): SpeechSynthesisVoice | null {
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
  bestVoice: SpeechSynthesisVoice,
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
    utterance.voice = bestVoice;
    utterance.lang =
      bestVoice.lang || (resolvedLang === 'bn' ? 'bn-BD' : 'en-US');
    utterance.rate = resolvedLang === 'bn' ? 0.94 : 0.98;
    utterance.pitch = 1.02;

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

function buildAudioChunkUrls(chunk: string, lang: Language): string[] {
  const q = encodeURIComponent(chunk);
  const tl = lang === 'bn' ? 'bn' : 'en';
  return [
    `/api/tts?lang=${tl}&q=${q}`,
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${q}`,
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${tl}&q=${q}`,
  ];
}

function playAudioUrlCandidates(
  win: AudioWindow,
  urls: string[],
  urlIndex: number,
  session: number,
  playbackRate: number,
  onFinished: () => void,
  onAllFailed: () => void
): void {
  if (session !== audioSessionId) return;
  if (urlIndex >= urls.length || !win.Audio) {
    onAllFailed();
    return;
  }

  const audio = new win.Audio(urls[urlIndex]);
  audio.playbackRate = playbackRate;
  activeAudio = audio;

  const tryNextSource = () => {
    if (session !== audioSessionId) return;
    if (activeAudio === audio) {
      activeAudio = null;
    }
    playAudioUrlCandidates(
      win,
      urls,
      urlIndex + 1,
      session,
      playbackRate,
      onFinished,
      onAllFailed
    );
  };

  audio.onended = () => {
    if (session !== audioSessionId) return;
    if (activeAudio === audio) {
      activeAudio = null;
    }
    onFinished();
  };
  audio.onerror = tryNextSource;

  audio.play().catch(tryNextSource);
}

function playWebAudioTtsChunks(
  clean: string,
  resolvedLang: Language,
  session: number,
  callbacks?: {
    onDone?: () => void;
    onError?: () => void;
  }
): boolean {
  const win = typeof window !== 'undefined' ? (window as AudioWindow) : undefined;
  if (!win?.Audio) return false;

  ensureNoReferrerMeta();

  const chunks = splitSpeechChunks(clean, 160);
  const playbackRate = resolvedLang === 'bn' ? 0.96 : 1.0;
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
    const urls = buildAudioChunkUrls(chunk, resolvedLang);

    playAudioUrlCandidates(
      win,
      urls,
      0,
      session,
      playbackRate,
      playNext,
      () => {
        if (session !== audioSessionId) return;
        activeAudio = null;
        callbacks?.onError?.();
      }
    );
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
  const trimmed = text.trim();
  if (!trimmed) {
    callbacks?.onDone?.();
    return;
  }

  stopSpeaking();
  const currentSession = audioSessionId;
  const resolvedLang: Language = hasBengaliScript(trimmed) ? 'bn' : lang;
  const clean = resolvedLang === 'bn' ? toBengaliDigits(trimmed) : trimmed;
  callbacks?.onStart?.();

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    void ensureVoicesLoaded().then((voices) => {
      if (currentSession !== audioSessionId) return;

      const bestVoice = pickBestVoice(resolvedLang, voices);

      // Tier 1: Genuine matching OS/browser voice (strictly Bengali for 'bn')
      if (bestVoice && speakViaWebSynthesis(clean, resolvedLang, bestVoice, callbacks)) {
        return;
      }

      // Tier 2: Chunked audio TTS (/api/tts -> translate_tts no-referrer)
      // Never fall back to speechSynthesis for 'bn' without a Bengali voice,
      // because browsers without a Bengali voice speak with an English voice.
      if (playWebAudioTtsChunks(clean, resolvedLang, currentSession, callbacks)) {
        return;
      }

      callbacks?.onError?.();
    });
    return;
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
  if (Platform.OS !== 'web') {
    return Boolean(getNativeSpeechModule());
  }
  if (typeof window === 'undefined') {
    return false;
  }
  const win = window as SpeechWindow;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function clearNativeSubs(): void {
  for (const sub of nativeSubs) {
    try {
      sub.remove();
    } catch {
      // Ignore
    }
  }
  nativeSubs = [];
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
  const nativeMod = getNativeSpeechModule();
  if (nativeMod) {
    try {
      nativeMod.stop();
    } catch {
      // Ignore
    }
    clearNativeSubs();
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

  if (Platform.OS !== 'web') {
    const nativeMod = getNativeSpeechModule();
    if (!nativeMod) {
      handlers.onError(
        lang === 'bn'
          ? 'এই ডিভাইসে ভয়েস ইনপুট পাওয়া যায়নি।'
          : 'Speech recognition is unavailable on this device.'
      );
      handlers.onEnd?.();
      return false;
    }

    let latestTranscript = '';
    let delivered = false;

    void nativeMod
      .requestPermissionsAsync()
      .then((perm) => {
        if (!perm.granted) {
          handlers.onError(
            lang === 'bn'
              ? 'মাইক্রোফোন ব্যবহারের অনুমতি দিন।'
              : 'Please allow microphone permission.'
          );
          handlers.onEnd?.();
          return;
        }

        clearNativeSubs();
        nativeSubs = [
          nativeMod.addListener('result', (ev) => {
            const piece = (ev.results?.[0]?.transcript ?? '').trim();
            if (piece) {
              latestTranscript = piece;
              if (!ev.isFinal) {
                handlers.onInterim?.(piece);
              }
            }
            if (ev.isFinal && piece && !delivered) {
              delivered = true;
              handlers.onResult(piece);
            }
          }),
          nativeMod.addListener('error', (ev) => {
            clearNativeSubs();
            const msg =
              ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
                ? lang === 'bn'
                  ? 'মাইক্রোফোন ব্যবহারের অনুমতি দিন।'
                  : 'Please allow microphone permission.'
                : ev.error === 'no-speech'
                  ? lang === 'bn'
                    ? 'কোনো কথা শোনা যায়নি, আবার চেষ্টা করুন।'
                    : 'No speech detected. Please try again.'
                  : lang === 'bn'
                    ? 'ভয়েস বুঝতে সমস্যা হয়েছে, আবার বলুন।'
                    : 'Could not recognize speech. Please try again.';
            handlers.onError(msg);
          }),
          nativeMod.addListener('end', () => {
            clearNativeSubs();
            if (latestTranscript && !delivered) {
              delivered = true;
              handlers.onResult(latestTranscript);
            }
            handlers.onEnd?.();
          }),
        ];

        nativeMod.start({
          lang: lang === 'bn' ? 'bn-BD' : 'en-US',
          interimResults: true,
          continuous: false,
        });
      })
      .catch(() => {
        clearNativeSubs();
        handlers.onError(
          lang === 'bn'
            ? 'মাইক্রোফোন চালু করা যায়নি।'
            : 'Could not start microphone.'
        );
        handlers.onEnd?.();
      });
    return true;
  }

  if (typeof window === 'undefined') {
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
