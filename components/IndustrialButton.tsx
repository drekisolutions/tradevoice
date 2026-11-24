import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import {
  hitTargets,
  iconSizes,
  motion,
  primitives,
  shadows,
  ThemeMode,
} from '../constants/theme';
import { triggerHaptic, useReducedMotion, useTradeTheme } from './useTradeTheme';

export type IndustrialButtonVariant =
  | 'primary'
  | 'secondary'
  | 'dark'
  | 'ghost'
  | 'danger'
  | 'whatsapp'
  | 'sms';

export interface IndustrialButtonProps {
  label: string;
  onPress: () => void;
  variant?: IndustrialButtonVariant;
  icon?: LucideIcon | React.ReactNode;
  iconRight?: LucideIcon | React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  uppercase?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

function renderSlotIcon(
  slot: LucideIcon | React.ReactNode | undefined,
  color: string
): React.ReactNode {
  if (!slot) return null;
  if (React.isValidElement(slot)) {
    return slot;
  }
  const IconComp = slot as LucideIcon;
  return (
    <IconComp
      size={iconSizes.sm}
      color={color}
      strokeWidth={iconSizes.strokeWidth}
    />
  );
}

/**
 * Rugged gloved-thumb industrial button:
 * >= 56dp height, crisp 10dp chamfer-inspired radius, bold Barlow Condensed
 * uppercase or Barlow Bold label, Lucide icon slot, loading spinner, and
 * native Android ripple + haptics.
 */
export function IndustrialButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  uppercase = true,
  fullWidth = false,
  haptic = true,
  themeMode,
  style,
  textStyle,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: IndustrialButtonProps) {
  const theme = useTradeTheme(themeMode);
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const isDisabled = disabled || loading;

  const palette = (() => {
    switch (variant) {
      case 'primary':
        return {
          bg: theme.colors.accentPrimary,
          bgPressed: theme.colors.accentPressed,
          border: theme.colors.accentPressed,
          text: theme.colors.textOnAccent,
          ripple: 'rgba(255, 255, 255, 0.22)',
          elevated: true,
        };
      case 'secondary':
        return {
          bg: theme.colors.bgSurface,
          bgPressed: theme.colors.bgSurfaceElevated,
          border: theme.colors.borderStrong,
          text: theme.colors.textPrimary,
          ripple: theme.colors.ripple,
          elevated: true,
        };
      case 'dark':
        return {
          bg: primitives.colors.cabCharcoal,
          bgPressed: primitives.colors.brushedSteel,
          border: primitives.colors.slateStone,
          text: primitives.colors.chalkWhite,
          ripple: 'rgba(250, 248, 245, 0.16)',
          elevated: true,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          bgPressed: theme.colors.bgSurfaceElevated,
          border: 'transparent',
          text: theme.colors.textAccentLink,
          ripple: theme.colors.ripple,
          elevated: false,
        };
      case 'danger':
        return {
          bg: theme.colors.destructiveBg,
          bgPressed: theme.colors.destructiveBg,
          border: theme.colors.destructive,
          text: theme.colors.destructive,
          ripple: 'rgba(185, 28, 28, 0.16)',
          elevated: false,
        };
      case 'whatsapp':
        return {
          bg: theme.colors.whatsappGreen,
          bgPressed: '#166534',
          border: '#14532D',
          text: primitives.colors.pureWhite,
          ripple: 'rgba(255, 255, 255, 0.20)',
          elevated: true,
        };
      case 'sms':
        return {
          bg:
            theme.mode === 'dark'
              ? primitives.colors.brushedSteel
              : primitives.colors.castIronInk,
          bgPressed: primitives.colors.slateStone,
          border:
            theme.mode === 'dark'
              ? primitives.colors.weatheredZinc
              : primitives.colors.castIronInk,
          text: primitives.colors.pureWhite,
          ripple: 'rgba(255, 255, 255, 0.18)',
          elevated: true,
        };
    }
  })();

  const handlePressIn = () => {
    if (isDisabled || reducedMotion) return;
    Animated.timing(scale, {
      toValue: motion.pressScale,
      duration: motion.instant,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.timing(scale, {
      toValue: 1,
      duration: motion.fast,
      useNativeDriver: true,
    }).start();
  };

  const handlePress = () => {
    if (isDisabled) return;
    if (haptic) {
      triggerHaptic(variant === 'danger' ? 'medium' : 'light');
    }
    onPress();
  };

  const textColor = isDisabled ? theme.colors.textMuted : palette.text;
  const displayLabel = uppercase ? label.toUpperCase() : label;

  return (
    <Animated.View
      style={[
        fullWidth ? styles.fullWidth : undefined,
        { transform: [{ scale }] },
        style,
      ]}
    >
      <Pressable
        testID={testID}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        android_ripple={{ color: palette.ripple, borderless: false }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        style={({ pressed }) => [
          styles.button,
          palette.elevated && !isDisabled ? shadows.card : shadows.none,
          {
            backgroundColor: isDisabled
              ? theme.colors.borderSubtle
              : pressed
                ? palette.bgPressed
                : palette.bg,
            borderColor: isDisabled ? theme.colors.borderDefault : palette.border,
            borderWidth:
              variant === 'ghost' && !isDisabled
                ? 0
                : primitives.borderWidth.structural,
          },
        ]}
      >
        <View style={styles.contentRow}>
          {loading ? (
            <ActivityIndicator size="small" color={textColor} />
          ) : (
            renderSlotIcon(icon, textColor)
          )}

          <Text
            numberOfLines={1}
            style={[
              styles.label,
              {
                color: textColor,
                fontFamily: uppercase
                  ? theme.fonts.displayBold
                  : theme.fonts.sansBold,
                fontSize: uppercase ? 19 : 16,
                letterSpacing: uppercase ? 0.6 : 0.1,
              },
              textStyle,
            ]}
          >
            {displayLabel}
          </Text>

          {!loading ? renderSlotIcon(iconRight, textColor) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    width: '100%',
  },
  button: {
    minHeight: hitTargets.primaryButton,
    borderRadius: 10,
    paddingHorizontal: primitives.space.lg,
    paddingVertical: primitives.space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.space.sm,
  },
  label: {
    lineHeight: 22,
    textAlign: 'center',
  },
});

export default IndustrialButton;
