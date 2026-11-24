import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { LoaderCircle, Mic, Square } from 'lucide-react-native';
import {
  hitTargets,
  iconSizes,
  motion,
  primitives,
  shadows,
  ThemeMode,
} from '../constants/theme';
import { triggerHaptic, useReducedMotion, useTradeTheme } from './useTradeTheme';

export interface VoiceMicBeaconProps {
  isRecording: boolean;
  isParsing?: boolean;
  volumeLevel?: number; // 0..1
  elapsedSeconds?: number;
  disabled?: boolean;
  statusLabel?: string;
  hintText?: string;
  onPress: () => void;
  onLongPress?: () => void;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const VU_BAR_COUNT = 24;
const VU_HEIGHT = 40;
const VU_BASELINE = 4;

// Deterministic center-weighted acoustic bar profile so 24 bars animate smoothly
const BAR_WEIGHTS = Array.from({ length: VU_BAR_COUNT }, (_, idx) => {
  const center = (VU_BAR_COUNT - 1) / 2;
  const normDist = Math.abs(idx - center) / center; // 0 at center, 1 at edges
  const bell = 1 - Math.pow(normDist, 1.55) * 0.65;
  const harmonic = 0.82 + 0.18 * Math.sin(idx * 1.45 + 0.6);
  return bell * harmonic;
});

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Hero 96dp Safety Signal Orange push-to-talk beacon with concentric pulsing
 * outer halo rings, 24-bar industrial SVG acoustic VU meter, tactile status
 * pill, and gloved-thumb haptic response.
 */
export function VoiceMicBeacon({
  isRecording,
  isParsing = false,
  volumeLevel = 0,
  elapsedSeconds,
  disabled = false,
  statusLabel,
  hintText,
  onPress,
  onLongPress,
  themeMode,
  style,
  testID,
}: VoiceMicBeaconProps) {
  const theme = useTradeTheme(themeMode);
  const reducedMotion = useReducedMotion();

  const clampedVolume = Number.isFinite(volumeLevel)
    ? Math.max(0, Math.min(1, volumeLevel))
    : 0;

  const pressScale = useRef(new Animated.Value(1)).current;
  const haloAnim = useRef(new Animated.Value(0)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef(0);

  useEffect(() => {
    if (!isRecording || reducedMotion) {
      haloAnim.stopAnimation();
      haloAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloAnim, {
          toValue: 1,
          duration: motion.micPulseCycle / 2,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(haloAnim, {
          toValue: 0,
          duration: motion.micPulseCycle / 2,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [haloAnim, isRecording, reducedMotion]);

  useEffect(() => {
    if (!isParsing || reducedMotion) {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [isParsing, reducedMotion, spinAnim]);

  if (isRecording) {
    phaseRef.current = (phaseRef.current + 0.45 + clampedVolume * 0.6) % (Math.PI * 2);
  }

  const vuBars = useMemo(() => {
    const barW = theme.components.micBeacon.vuBarWidth;
    const barGap = theme.components.micBeacon.vuBarGap;
    const phase = phaseRef.current;

    return BAR_WEIGHTS.map((weight, idx) => {
      if (!isRecording) {
        return {
          x: idx * (barW + barGap),
          height: VU_BASELINE,
          y: (VU_HEIGHT - VU_BASELINE) / 2,
          active: false,
          peak: false,
        };
      }

      const ripple = 0.72 + 0.28 * Math.sin(phase + idx * 0.65);
      const level = Math.max(0.14, clampedVolume * weight * ripple);
      const barH = Math.max(6, Math.round(level * VU_HEIGHT));
      return {
        x: idx * (barW + barGap),
        height: barH,
        y: Math.round((VU_HEIGHT - barH) / 2),
        active: true,
        peak: level > 0.78,
      };
    });
  }, [
    clampedVolume,
    isRecording,
    theme.components.micBeacon.vuBarGap,
    theme.components.micBeacon.vuBarWidth,
  ]);

  const vuTotalWidth =
    VU_BAR_COUNT * theme.components.micBeacon.vuBarWidth +
    (VU_BAR_COUNT - 1) * theme.components.micBeacon.vuBarGap;

  const resolvedStatusText =
    statusLabel ??
    (isParsing
      ? 'PARSING JOB...'
      : isRecording
        ? 'LISTENING — TAP TO STOP'
        : 'TAP TO DICTATE');

  const beaconBg = disabled
    ? theme.components.micBeacon.bgDisabled
    : isRecording
      ? theme.components.micBeacon.bgRecording
      : theme.components.micBeacon.bgIdle;

  const ringColor = isRecording
    ? primitives.colors.overdueCrimsonLight
    : primitives.colors.highVisOrange;

  const outerRingScale = isRecording
    ? haloAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.18 + clampedVolume * 0.14],
      })
    : 1;

  const outerRingOpacity = isRecording
    ? haloAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.55, 0.15],
      })
    : 0.25;

  const innerRingScale = isRecording
    ? haloAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.09 + clampedVolume * 0.08],
      })
    : 1;

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const handlePressIn = () => {
    if (disabled || isParsing || reducedMotion) return;
    Animated.timing(pressScale, {
      toValue: motion.micPressScale,
      duration: motion.instant,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.timing(pressScale, {
      toValue: 1,
      duration: motion.fast,
      useNativeDriver: true,
    }).start();
  };

  const handlePress = () => {
    if (disabled || isParsing) return;
    triggerHaptic(isRecording ? 'medium' : 'heavy');
    onPress();
  };

  const handleLongPress = () => {
    if (disabled || isParsing || !onLongPress) return;
    triggerHaptic('heavy');
    onLongPress();
  };

  const pillBg = isParsing
    ? primitives.colors.cabCharcoal
    : isRecording
      ? primitives.colors.overdueCrimson
      : theme.mode === 'dark'
        ? primitives.colors.gunmetalCard
        : primitives.colors.cabCharcoal;

  return (
    <View testID={testID} style={[styles.root, style]}>
      {/* 24-Bar Industrial Acoustic VU Meter */}
      <View style={styles.vuRow}>
        <Svg
          width={vuTotalWidth}
          height={VU_HEIGHT}
          viewBox={`0 0 ${vuTotalWidth} ${VU_HEIGHT}`}
          accessibilityLabel="Acoustic volume meter"
        >
          {vuBars.map((bar, idx) => (
            <Rect
              key={idx}
              x={bar.x}
              y={bar.y}
              width={theme.components.micBeacon.vuBarWidth}
              height={bar.height}
              rx={2}
              fill={
                !bar.active
                  ? theme.components.micBeacon.vuBarIdle
                  : bar.peak
                    ? primitives.colors.safetySignalOrange
                    : theme.components.micBeacon.vuBarActive
              }
            />
          ))}
        </Svg>

        {typeof elapsedSeconds === 'number' && isRecording ? (
          <Text
            style={[
              styles.timerText,
              {
                color: theme.colors.textPrimary,
                fontFamily: theme.fonts.monoBold,
              },
            ]}
          >
            {formatElapsed(elapsedSeconds)}
          </Text>
        ) : null}
      </View>

      {/* Concentric Halo + 96dp Push-To-Talk Beacon */}
      <View style={styles.beaconStage}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.outerHalo,
            {
              borderColor: ringColor,
              opacity: isRecording ? outerRingOpacity : 0.3,
              transform: [{ scale: outerRingScale }],
            },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.innerHalo,
            {
              borderColor: isRecording
                ? primitives.colors.overdueCrimson
                : theme.colors.borderStrong,
              transform: [{ scale: innerRingScale }],
            },
          ]}
        />

        <Animated.View style={{ transform: [{ scale: pressScale }] }}>
          <Pressable
            onPress={handlePress}
            onLongPress={onLongPress ? handleLongPress : undefined}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled || isParsing}
            android_ripple={{
              color: 'rgba(255, 255, 255, 0.25)',
              borderless: false,
              radius: hitTargets.voiceMicDiameter / 2,
            }}
            accessibilityRole="button"
            accessibilityLabel={resolvedStatusText}
            accessibilityHint={
              hintText ??
              (isRecording
                ? 'Stops voice recording and parses invoice'
                : 'Starts voice recording to create a work order')
            }
            accessibilityState={{
              disabled: disabled || isParsing,
              busy: isParsing,
            }}
            style={({ pressed }) => [
              styles.beaconButton,
              shadows.beacon,
              {
                backgroundColor: beaconBg,
                borderColor: isRecording
                  ? primitives.colors.chalkWhite
                  : primitives.colors.safetyOrangeDeep,
                opacity: pressed && !disabled ? 0.92 : 1,
              },
            ]}
          >
            {isParsing ? (
              <Animated.View style={{ transform: [{ rotate: spinRotate }] }}>
                <LoaderCircle
                  size={iconSizes.xl}
                  color={primitives.colors.pureWhite}
                  strokeWidth={iconSizes.strokeWidth}
                />
              </Animated.View>
            ) : isRecording ? (
              <Square
                size={28}
                color={primitives.colors.pureWhite}
                fill={primitives.colors.pureWhite}
                strokeWidth={iconSizes.strokeWidth}
              />
            ) : (
              <Mic
                size={iconSizes.xl}
                color={primitives.colors.pureWhite}
                strokeWidth={iconSizes.strokeWidth}
              />
            )}
          </Pressable>
        </Animated.View>
      </View>

      {/* High-Contrast Tactile Status Pill */}
      <View
        style={[
          styles.statusPill,
          {
            backgroundColor: pillBg,
            borderColor: isRecording
              ? primitives.colors.overdueCrimsonLight
              : primitives.colors.brushedSteel,
          },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor: isParsing
                ? primitives.colors.pendingBrassLight
                : isRecording
                  ? primitives.colors.chalkWhite
                  : primitives.colors.safetySignalOrange,
            },
          ]}
        />
        <Text
          style={[
            styles.statusText,
            {
              color: primitives.colors.chalkWhite,
              fontFamily: theme.fonts.displayBold,
            },
          ]}
        >
          {resolvedStatusText}
        </Text>
      </View>

      {hintText ? (
        <Text
          style={[
            styles.hintText,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.fonts.sansMedium,
            },
          ]}
        >
          {hintText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.space.md,
  },
  vuRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.space.xs,
  },
  timerText: {
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums'],
  },
  beaconStage: {
    width: 136,
    height: 136,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    position: 'absolute',
    width: hitTargets.voiceRingDiameter + 12,
    height: hitTargets.voiceRingDiameter + 12,
    borderRadius: primitives.radii.full,
    borderWidth: 2,
  },
  innerHalo: {
    position: 'absolute',
    width: hitTargets.voiceMicDiameter + 14,
    height: hitTargets.voiceMicDiameter + 14,
    borderRadius: primitives.radii.full,
    borderWidth: 1.5,
  },
  beaconButton: {
    width: hitTargets.voiceMicDiameter,
    height: hitTargets.voiceMicDiameter,
    borderRadius: primitives.radii.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
    paddingHorizontal: primitives.space.lg,
    paddingVertical: primitives.space.sm,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: primitives.radii.full,
  },
  statusText: {
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: 0.9,
  },
  hintText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: primitives.space.lg,
  },
});

export default VoiceMicBeacon;
