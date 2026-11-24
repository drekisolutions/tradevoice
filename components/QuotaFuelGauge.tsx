import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { ChevronRight, ShieldCheck, Zap } from 'lucide-react-native';
import {
  hitTargets,
  iconSizes,
  primitives,
  ThemeMode,
} from '../constants/theme';
import { FREE_INVOICE_LIMIT, PlanTier } from '../lib/types';
import { triggerHaptic, useTradeTheme } from './useTradeTheme';

export interface QuotaFuelGaugeProps {
  plan: PlanTier;
  invoicesCreatedCount: number;
  limit?: number;
  onPress?: () => void;
  compact?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Honest 2-segment mechanical fuel-gauge meter displaying exact free invoice
 * quota ("0 of 2 FREE", "1 of 2 FREE", "2 of 2 USED — GO PRO") or
 * "PRO UNLIMITED" when subscribed. Tappable to navigate to /upgrade.
 */
export function QuotaFuelGauge({
  plan,
  invoicesCreatedCount,
  limit = FREE_INVOICE_LIMIT,
  onPress,
  compact = false,
  themeMode,
  style,
  testID,
}: QuotaFuelGaugeProps) {
  const theme = useTradeTheme(themeMode);

  const safeLimit = Math.max(1, Math.floor(limit));
  const used = Math.max(
    0,
    Math.min(
      safeLimit,
      Number.isFinite(invoicesCreatedCount)
        ? Math.floor(invoicesCreatedCount)
        : 0
    )
  );
  const isPro = plan === 'premium';
  const isExhausted = !isPro && used >= safeLimit;
  const isLastFree = !isPro && used === safeLimit - 1;

  const labelText = isPro
    ? 'PRO UNLIMITED'
    : isExhausted
      ? `${used} of ${safeLimit} USED — GO PRO`
      : `${used} of ${safeLimit} FREE`;

  const remainingSegments = isPro ? safeLimit : Math.max(0, safeLimit - used);

  const containerBg =
    theme.mode === 'dark'
      ? primitives.colors.gunmetalCard
      : primitives.colors.cabCharcoal;

  const containerBorder = isPro
    ? primitives.colors.safetySignalOrange
    : isExhausted
      ? primitives.colors.overdueCrimsonLight
      : primitives.colors.brushedSteel;

  const accentTextColor = isPro
    ? primitives.colors.signalOrangeLight
    : isExhausted
      ? primitives.colors.overdueCrimsonLight
      : isLastFree
        ? primitives.colors.pendingBrassLight
        : primitives.colors.chalkWhite;

  const handlePress = () => {
    if (!onPress) return;
    triggerHaptic('light');
    onPress();
  };

  const innerContent = (
    <View
      style={[
        styles.housing,
        compact ? styles.housingCompact : undefined,
        {
          backgroundColor: containerBg,
          borderColor: containerBorder,
        },
      ]}
    >
      {isPro ? (
        <View style={styles.proRow}>
          <ShieldCheck
            size={iconSizes.sm}
            color={primitives.colors.highVisOrange}
            strokeWidth={iconSizes.strokeWidth}
          />
          <Text
            style={[
              styles.labelText,
              {
                color: accentTextColor,
                fontFamily: theme.fonts.monoBold,
              },
            ]}
          >
            {labelText}
          </Text>
        </View>
      ) : (
        <View style={styles.freeRow}>
          {/* Segmented Mechanical Fuel Cells */}
          <View style={styles.segmentsRow} accessibilityElementsHidden>
            {Array.from({ length: safeLimit }, (_, index) => {
              const hasFuel = index < remainingSegments;
              const cellColor = !hasFuel
                ? primitives.colors.brushedSteel
                : isLastFree
                  ? primitives.colors.pendingBrassLight
                  : primitives.colors.safetySignalOrange;

              return (
                <View
                  key={index}
                  style={[
                    styles.fuelCell,
                    {
                      backgroundColor: cellColor,
                      borderColor: hasFuel
                        ? primitives.colors.orangeBorderDark
                        : primitives.colors.slateStone,
                    },
                  ]}
                />
              );
            })}
          </View>

          <Text
            numberOfLines={1}
            style={[
              styles.labelText,
              {
                color: accentTextColor,
                fontFamily: theme.fonts.monoBold,
              },
            ]}
          >
            {labelText}
          </Text>

          {onPress ? (
            isExhausted ? (
              <Zap
                size={iconSizes.xs}
                color={primitives.colors.highVisOrange}
                strokeWidth={iconSizes.strokeWidth}
              />
            ) : (
              <ChevronRight
                size={iconSizes.xs}
                color={primitives.colors.brushedZinc}
                strokeWidth={iconSizes.strokeWidth}
              />
            )
          ) : null}
        </View>
      )}
    </View>
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        accessibilityLabel={labelText}
        style={style}
      >
        {innerContent}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      hitSlop={hitTargets.defaultHitSlop}
      android_ripple={{ color: 'rgba(255, 255, 255, 0.16)', borderless: false }}
      accessibilityRole="button"
      accessibilityLabel={
        isPro ? 'TradeVoice Pro unlimited plan' : `${labelText}. Tap to upgrade.`
      }
      style={({ pressed }) => [
        styles.pressableWrap,
        { opacity: pressed ? 0.88 : 1 },
        style,
      ]}
    >
      {innerContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressableWrap: {
    minHeight: hitTargets.minCompact,
    justifyContent: 'center',
  },
  housing: {
    minHeight: 40,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.xs + 2,
    justifyContent: 'center',
  },
  housingCompact: {
    paddingHorizontal: primitives.space.sm + 2,
  },
  proRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs + 2,
  },
  freeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  segmentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fuelCell: {
    width: 14,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
  },
  labelText: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
});

export default QuotaFuelGauge;
