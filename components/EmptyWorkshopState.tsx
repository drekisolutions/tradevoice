import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import type { LucideIcon } from 'lucide-react-native';
import {
  ClipboardList,
  MessageSquare,
  Wrench,
} from 'lucide-react-native';
import {
  iconSizes,
  primitives,
  shadows,
  ThemeMode,
} from '../constants/theme';
import { IndustrialButton } from './IndustrialButton';
import { useTradeTheme } from './useTradeTheme';

export interface EmptyWorkshopStateProps {
  title: string;
  description: string;
  variant?: 'invoices' | 'leads' | 'generic';
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: LucideIcon | React.ReactNode;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Honest, crisp workshop empty-state card featuring custom inline SVG
 * schematic linework + Lucide icon badge, clear next-step copy, and
 * optional gloved-thumb CTA (zero fabricated metrics or stock URLs).
 */
export function EmptyWorkshopState({
  title,
  description,
  variant = 'generic',
  actionLabel,
  onAction,
  actionIcon,
  secondaryLabel,
  onSecondaryAction,
  themeMode,
  style,
  testID,
}: EmptyWorkshopStateProps) {
  const theme = useTradeTheme(themeMode);

  const Icon =
    variant === 'invoices'
      ? ClipboardList
      : variant === 'leads'
        ? MessageSquare
        : Wrench;

  const lineStroke = theme.colors.borderStrong;
  const paperFill =
    theme.mode === 'dark'
      ? primitives.colors.brushedSteel
      : primitives.colors.workOrderCream;

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        shadows.card,
        {
          backgroundColor: theme.colors.bgSurface,
          borderColor: theme.colors.borderDefault,
        },
        style,
      ]}
    >
      {/* Custom SVG Workshop Blueprint Motif */}
      <View style={styles.motifWrap} accessibilityElementsHidden>
        <Svg width={120} height={84} viewBox="0 0 120 84">
          {/* Technical grid frame */}
          <Rect
            x={8}
            y={8}
            width={104}
            height={68}
            rx={8}
            fill={paperFill}
            stroke={lineStroke}
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          {/* Work-order ticket outline */}
          <Path
            d="M 38 18 L 72 18 L 82 28 L 82 66 L 38 66 Z"
            fill={theme.colors.bgSurface}
            stroke={theme.colors.textPrimary}
            strokeWidth={1.75}
          />
          <Path
            d="M 72 18 L 72 28 L 82 28"
            fill="none"
            stroke={primitives.colors.safetySignalOrange}
            strokeWidth={1.75}
          />
          {/* Blank ticket lines */}
          <Line
            x1={46}
            y1={36}
            x2={74}
            y2={36}
            stroke={lineStroke}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Line
            x1={46}
            y1={44}
            x2={68}
            y2={44}
            stroke={lineStroke}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Line
            x1={46}
            y1={52}
            x2={60}
            y2={52}
            stroke={primitives.colors.safetySignalOrange}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>

        <View
          style={[
            styles.iconStamp,
            {
              backgroundColor: primitives.colors.cabCharcoal,
              borderColor: primitives.colors.safetySignalOrange,
            },
          ]}
        >
          <Icon
            size={iconSizes.md}
            color={primitives.colors.highVisOrange}
            strokeWidth={iconSizes.strokeWidth}
          />
        </View>
      </View>

      <Text
        style={[
          styles.title,
          {
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.displayBold,
          },
        ]}
      >
        {title.toUpperCase()}
      </Text>

      <Text
        style={[
          styles.description,
          {
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.sansRegular,
          },
        ]}
      >
        {description}
      </Text>

      {actionLabel && onAction ? (
        <View style={styles.actionsWrap}>
          <IndustrialButton
            label={actionLabel}
            onPress={onAction}
            variant="primary"
            icon={actionIcon}
            fullWidth
            themeMode={theme.mode}
          />
          {secondaryLabel && onSecondaryAction ? (
            <IndustrialButton
              label={secondaryLabel}
              onPress={onSecondaryAction}
              variant="secondary"
              fullWidth
              themeMode={theme.mode}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.xl,
    alignItems: 'center',
    gap: primitives.space.md,
  },
  motifWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: primitives.space.xs,
  },
  iconStamp: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 40,
    height: 40,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  actionsWrap: {
    width: '100%',
    gap: primitives.space.sm,
    marginTop: primitives.space.sm,
  },
});

export default EmptyWorkshopState;
