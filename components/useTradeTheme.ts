import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getTheme, ThemeMode, TradeVoiceTheme } from '../constants/theme';

export function useTradeTheme(themeMode?: ThemeMode): TradeVoiceTheme {
  const systemScheme = useColorScheme();
  const resolvedMode: ThemeMode =
    themeMode ?? (systemScheme === 'dark' ? 'dark' : 'light');
  return getTheme(resolvedMode);
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduced(enabled);
      }
    );

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}

export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'error';

export function triggerHaptic(kind: HapticKind): void {
  if (Platform.OS === 'web') return;

  switch (kind) {
    case 'light':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      break;
    case 'medium':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      break;
    case 'heavy':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      break;
    case 'success':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      break;
    case 'error':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      );
      break;
  }
}
