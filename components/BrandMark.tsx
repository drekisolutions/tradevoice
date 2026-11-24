import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { primitives, ThemeMode } from '../constants/theme';
import { useTradeTheme } from './useTradeTheme';

export interface BrandMarkProps {
  size?: number;
  variant?: 'dark-tile' | 'bare';
  showWordmark?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/**
 * TradeVoice BrandMark:
 * Three ascending Safety Signal Orange (#EA580C) soundwave bars
 * paired with a Work-Order Cream (#FAF7F0) folded-corner ticket
 * featuring an angled wrench-jaw negative-space notch.
 */
export function BrandMark({
  size = 40,
  variant = 'dark-tile',
  showWordmark = false,
  themeMode,
  style,
}: BrandMarkProps) {
  const theme = useTradeTheme(themeMode);

  // Ticket polygon with top-right folded corner and lower-right angled wrench-jaw cutout
  const ticketBodyPath = [
    'M 34 14',
    'L 46 14',
    'L 54 22',
    'L 54 34',
    'L 47.5 34',
    'L 43 39.5',
    'L 46.5 45',
    'L 54 45',
    'L 54 50',
    'L 34 50',
    'Z',
  ].join(' ');

  const foldCornerPath = 'M 46 14 L 46 22 L 54 22 Z';

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="image"
      accessibilityLabel="TradeVoice emblem"
    >
      <Svg width={size} height={size} viewBox="0 0 64 64">
        {variant === 'dark-tile' && (
          <Rect
            x={2}
            y={2}
            width={60}
            height={60}
            rx={12}
            fill={primitives.colors.cabCharcoal}
            stroke={primitives.colors.brushedSteel}
            strokeWidth={2}
          />
        )}

        {/* Three ascending Safety Signal Orange soundwave bars */}
        <Rect
          x={10.5}
          y={33}
          width={5}
          height={15}
          rx={2.5}
          fill={primitives.colors.safetySignalOrange}
        />
        <Rect
          x={18}
          y={24}
          width={5}
          height={24}
          rx={2.5}
          fill={primitives.colors.safetySignalOrange}
        />
        <Rect
          x={25.5}
          y={15}
          width={5}
          height={33}
          rx={2.5}
          fill={primitives.colors.safetySignalOrange}
        />

        {/* Folded-corner Work-Order Ticket with angled wrench-jaw negative space */}
        <Path d={ticketBodyPath} fill={primitives.colors.workOrderCream} />
        <Path d={foldCornerPath} fill={primitives.colors.safetySignalOrange} />
        {/* Crisp carbon-copy ticket lines */}
        <Rect
          x={37.5}
          y={22}
          width={6.5}
          height={2.4}
          rx={1}
          fill={primitives.colors.cabCharcoal}
        />
        <Rect
          x={37.5}
          y={27.5}
          width={11}
          height={2.4}
          rx={1}
          fill={primitives.colors.mutedStone}
        />
      </Svg>

      {showWordmark && (
        <View style={styles.wordmarkWrap}>
          <Text
            style={[
              styles.wordmarkPrimary,
              {
                color: theme.colors.textPrimary,
                fontFamily: theme.fonts.displayExtraBold,
              },
            ]}
          >
            TRADE
            <Text style={{ color: primitives.colors.safetySignalOrange }}>
              VOICE
            </Text>
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmarkWrap: {
    marginLeft: primitives.space.sm,
  },
  wordmarkPrimary: {
    fontSize: 22,
    lineHeight: 24,
    letterSpacing: 0.4,
  },
});

export default BrandMark;
