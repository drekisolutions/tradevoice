import { Platform } from 'react-native';
import type { EventSubscription } from 'expo-modules-core';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

type SpeechModuleType = typeof ExpoSpeechRecognitionModule;

interface WebSpeechRecognitionAlternative {
  transcript?: string;
}

interface WebSpeechRecognitionResult {
  isFinal?: boolean;
  length: number;
  [index: number]: WebSpeechRecognitionAlternative | undefined;
}

interface WebSpeechRecognitionEvent {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: WebSpeechRecognitionResult | undefined;
  };
}

interface WebSpeechRecognitionErrorEvent {
  error?: string;
  message?: string;
}

interface WebSpeechRecognitionInstance {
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
}

type WebSpeechRecognitionConstructor = new () => WebSpeechRecognitionInstance;

export interface SpeechCallbacks {
  onPartial?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onVolume?: (level: number) => void;
  onError?: (message: string, code?: string) => void;
  onEnd?: () => void;
}

export interface StartListeningOptions {
  lang?: string;
  contextualStrings?: string[];
}

const KEYBOARD_MIC_HINT =
  'Voice dictation is unavailable in this browser. Tap the microphone key on your iPhone keyboard in the Job Note box below.';

let activeSubscriptions: EventSubscription[] = [];
let activeWebRecognition: WebSpeechRecognitionInstance | null = null;
let webManualStop = false;

function getSpeechModule(): SpeechModuleType | null {
  try {
    // Dynamic require prevents crashes on web/unsupported environments or when native module is absent
    const mod = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: SpeechModuleType;
    };
    return mod?.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

function getWebSpeechConstructor(): WebSpeechRecognitionConstructor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: WebSpeechRecognitionConstructor;
    webkitSpeechRecognition?: WebSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function clearSubscriptions(): void {
  for (const sub of activeSubscriptions) {
    try {
      sub.remove();
    } catch {
      // Ignore cleanup failures
    }
  }
  activeSubscriptions = [];
}

function clearWebRecognition(): void {
  if (!activeWebRecognition) return;
  activeWebRecognition.onresult = null;
  activeWebRecognition.onerror = null;
  activeWebRecognition.onend = null;
  activeWebRecognition = null;
}

function normalizeVolume(rawValue: number): number {
  if (!Number.isFinite(rawValue)) return 0;
  // expo-speech-recognition emits roughly -2..10
  const normalized = (rawValue + 2) / 12;
  return Math.max(0, Math.min(1, normalized));
}

function mapWebSpeechError(code?: string, message?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Allow microphone permission in Safari Settings, or tap the microphone key on your iPhone keyboard in the Job Note box below.';
    case 'no-speech':
      return 'No speech detected. Tap the mic and speak clearly, or type your job note below.';
    case 'audio-capture':
      return 'No microphone input was detected. Tap the microphone key on your iPhone keyboard in the Job Note box below.';
    case 'network':
      return 'Speech service network error. Tap the microphone key on your iPhone keyboard in the Job Note box below.';
    default:
      return (
        message?.trim() ||
        'Could not transcribe speech in this browser. Tap the microphone key on your iPhone keyboard in the Job Note box below.'
      );
  }
}

function startWebSpeechListening(
  Ctor: WebSpeechRecognitionConstructor,
  callbacks: SpeechCallbacks,
  options: StartListeningOptions
): boolean {
  clearWebRecognition();
  webManualStop = false;

  try {
    const recognition = new Ctor();
    recognition.lang = options.lang ?? 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let emittedFinal = false;

    recognition.onresult = (event: WebSpeechRecognitionEvent) => {
      let fullTranscript = '';
      let hasFinal = false;
      const len = event?.results?.length ?? 0;
      for (let i = 0; i < len; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? '';
        if (piece) {
          fullTranscript += (fullTranscript ? ' ' : '') + piece.trim();
        }
        if (res?.isFinal) {
          hasFinal = true;
        }
      }

      const clean = fullTranscript.trim();
      if (!clean) return;

      callbacks.onVolume?.(0.65);
      if (hasFinal && !webManualStop) {
        emittedFinal = true;
        clearWebRecognition();
        callbacks.onFinal?.(clean);
      } else {
        callbacks.onPartial?.(clean);
      }
    };

    recognition.onerror = (event: WebSpeechRecognitionErrorEvent) => {
      const code = event?.error;
      clearWebRecognition();
      if (code === 'aborted' && webManualStop) {
        callbacks.onEnd?.();
        return;
      }
      callbacks.onError?.(mapWebSpeechError(code, event?.message), code);
    };

    recognition.onend = () => {
      clearWebRecognition();
      if (!emittedFinal) {
        callbacks.onEnd?.();
      }
    };

    activeWebRecognition = recognition;
    // Must be called synchronously inside the tap handler for iOS Safari user-gesture rules
    recognition.start();
    return true;
  } catch (err) {
    clearWebRecognition();
    callbacks.onError?.(
      err instanceof Error && err.message ? err.message : KEYBOARD_MIC_HINT,
      'service-not-allowed'
    );
    return false;
  }
}

export function isSpeechAvailable(): boolean {
  if (Platform.OS === 'web' && getWebSpeechConstructor()) {
    return true;
  }
  const mod = getSpeechModule();
  if (!mod || typeof mod.isRecognitionAvailable !== 'function') {
    return false;
  }
  try {
    return Boolean(mod.isRecognitionAvailable());
  } catch {
    return false;
  }
}

export async function requestSpeechPermission(): Promise<boolean> {
  if (Platform.OS === 'web' && getWebSpeechConstructor()) {
    return true;
  }
  const mod = getSpeechModule();
  if (!mod || typeof mod.requestPermissionsAsync !== 'function') {
    return false;
  }
  try {
    const response = await mod.requestPermissionsAsync();
    return Boolean(response?.granted);
  } catch {
    return false;
  }
}

export async function startListening(
  callbacks: SpeechCallbacks,
  options: StartListeningOptions = {}
): Promise<boolean> {
  if (Platform.OS === 'web') {
    const WebSpeechCtor = getWebSpeechConstructor();
    if (WebSpeechCtor) {
      return startWebSpeechListening(WebSpeechCtor, callbacks, options);
    }
    const mod = getSpeechModule();
    if (!mod || !isSpeechAvailable()) {
      callbacks.onError?.(KEYBOARD_MIC_HINT, 'service-not-allowed');
      return false;
    }
  }

  const mod = getSpeechModule();
  if (!mod) {
    callbacks.onError?.(
      Platform.OS === 'web'
        ? KEYBOARD_MIC_HINT
        : 'Voice recognition is unavailable on this device.',
      'service-not-allowed'
    );
    return false;
  }

  if (!isSpeechAvailable()) {
    callbacks.onError?.(
      Platform.OS === 'web'
        ? KEYBOARD_MIC_HINT
        : 'Speech recognition service is not available on this device. You can type or paste your job note below.',
      'service-not-allowed'
    );
    return false;
  }

  const granted = await requestSpeechPermission();
  if (!granted) {
    callbacks.onError?.(
      'Microphone permission is required for voice dictation.',
      'not-allowed'
    );
    return false;
  }

  clearSubscriptions();

  try {
    const resultSub = mod.addListener(
      'result',
      (event: ExpoSpeechRecognitionResultEvent) => {
        const topTranscript = event?.results?.[0]?.transcript?.trim() ?? '';
        if (!topTranscript) return;
        if (event.isFinal) {
          callbacks.onFinal?.(topTranscript);
        } else {
          callbacks.onPartial?.(topTranscript);
        }
      }
    );

    const volumeSub = mod.addListener(
      'volumechange',
      (event: { value: number }) => {
        callbacks.onVolume?.(normalizeVolume(event?.value ?? -2));
      }
    );

    const errorSub = mod.addListener(
      'error',
      (event: ExpoSpeechRecognitionErrorEvent) => {
        clearSubscriptions();
        callbacks.onError?.(
          event?.message || 'Speech recognition error.',
          event?.error
        );
      }
    );

    const endSub = mod.addListener('end', () => {
      clearSubscriptions();
      callbacks.onEnd?.();
    });

    activeSubscriptions = [resultSub, volumeSub, errorSub, endSub];

    mod.start({
      lang: options.lang ?? 'en-US',
      interimResults: true,
      continuous: false,
      addsPunctuation: true,
      contextualStrings: options.contextualStrings ?? [
        'invoice',
        'labor',
        'trip charge',
        'service call',
        'copper fittings',
        'water heater',
        'capacitor',
        'breaker',
        'net 15',
        'due on receipt',
      ],
    });

    return true;
  } catch (err) {
    clearSubscriptions();
    callbacks.onError?.(
      err instanceof Error ? err.message : 'Could not start speech recognition.'
    );
    return false;
  }
}

export function stopListening(): void {
  if (activeWebRecognition) {
    webManualStop = true;
    try {
      activeWebRecognition.stop();
    } catch {
      clearWebRecognition();
    }
    return;
  }

  const mod = getSpeechModule();
  if (!mod) {
    clearSubscriptions();
    return;
  }
  try {
    mod.stop();
  } catch {
    clearSubscriptions();
  }
}

export function abortListening(): void {
  if (activeWebRecognition) {
    webManualStop = true;
    const rec = activeWebRecognition;
    clearWebRecognition();
    try {
      rec.abort();
    } catch {
      // Ignore abort errors
    }
  }

  const mod = getSpeechModule();
  clearSubscriptions();
  if (!mod) return;
  try {
    mod.abort();
  } catch {
    // Ignore abort errors
  }
}
