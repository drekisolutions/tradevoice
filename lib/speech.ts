import type { EventSubscription } from 'expo-modules-core';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

type SpeechModuleType = typeof ExpoSpeechRecognitionModule;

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

let activeSubscriptions: EventSubscription[] = [];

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

function normalizeVolume(rawValue: number): number {
  if (!Number.isFinite(rawValue)) return 0;
  // expo-speech-recognition emits roughly -2..10
  const normalized = (rawValue + 2) / 12;
  return Math.max(0, Math.min(1, normalized));
}

export function isSpeechAvailable(): boolean {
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
  const mod = getSpeechModule();
  if (!mod) {
    callbacks.onError?.('Voice recognition is unavailable on this device.', 'service-not-allowed');
    return false;
  }

  if (!isSpeechAvailable()) {
    callbacks.onError?.(
      'Speech recognition service is not available on this device. You can type or paste your job note below.',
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
  const mod = getSpeechModule();
  clearSubscriptions();
  if (!mod) return;
  try {
    mod.abort();
  } catch {
    // Ignore abort errors
  }
}
