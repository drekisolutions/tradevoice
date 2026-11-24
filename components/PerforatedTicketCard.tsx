import React, { useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { primitives, shadows, ThemeMode } from '../constants/theme';
import { useTradeTheme } from './useTradeTheme';

export type PerforationEdge = 'top' | 'bottom' | 'both' | 'none';
export type TicketSurfaceMode = 'paper' | 'adaptive' | 'dark-card';

export interface PerforatedTicketCardProps {
  children: React.ReactNode;
  ticketNumber?: string;
  ticketDate?: string;
  shopName?: string;
  headerRight?: React.ReactNode;
  perforationEdge?: PerforationEdge;
  surface?: TicketSurfaceMode;
  accentStripe?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const TOOTH_HEIGHT = 7;
const TOOTH_PITCH = 12;

function buildSerratedPath(
  width: number,
  edge: 'top' | 'bottom'
): string {
  if (width <= 0) return '';
  const count = Math.max(1, Math.ceil(width / TOOTH_PITCH));
  const step = width / count;
  const half = step / 2;

  if (edge === 'top') {
    const parts = [`M 0 ${TOOTH_HEIGHT}`];
    for (let i = 0; i < count; i += 1) {
      const xMid = (i * step + half).toFixed(2);
      const xEnd = ((i + 1) * step).toFixed(2);
      parts.push(`L ${xMid} 0 L ${xEnd} ${TOOTH_HEIGHT}`);
    }
    parts.push(`L ${width.toFixed(2)} ${TOOTH_HEIGHT} L 0 ${TOOTH_HEIGHT} Z`);
    return parts.join(' ');
  }

  const parts = ['M 0 0'];
  for (let i = 0; i < count; i += 1) {
    const xMid = (i * step + half).toFixed(2);
    const xEnd = ((i + 1) * step).toFixed(2);
    parts.push(`L ${xMid} ${TOOTH_HEIGHT} L ${xEnd} 0`);
  }
  parts.push(`L ${width.toFixed(2)} 0 L 0 0 Z`);
  return parts.join(' ');
}

/**
 * Physical work-order / carbon-copy shop ticket container with SVG zig-zag
 * perforated tear-off edges, 1.5dp galvanized steel rules, and stamped header.
 */
export function PerforatedTicketCard({
  children,
  ticketNumber,
  ticketDate,
  shopName,
  headerRight,
  perforationEdge = 'both',
  surface = 'paper',
  accentStripe = true,
  themeMode,
  style,
  contentStyle,
  testID,
}: PerforatedTicketCardProps) {
  const theme = useTradeTheme(themeMode);
  const [measuredWidth, setMeasuredWidth] = useState(340);

  const isDarkSurface =
    surface === 'dark-card' ||
    (surface === 'adaptive' && theme.mode === 'dark');

  const fillBg = isDarkSurface
    ? primitives.colors.gunmetalCard
    : primitives.colors.workOrderCream;
  const inkColor = isDarkSurface
    ? primitives.colors.chalkWhite
    : primitives.colors.castIronInk;
  const mutedColor = isDarkSurface
    ? primitives.colors.brushedZinc
    : primitives.colors.mutedStone;
  const ruleColor = isDarkSurface
    ? primitives.colors.slateStone
    : primitives.colors.galvanizedSteel;
  const borderEdgeColor = isDarkSurface
    ? primitives.colors.weatheredZinc
    : primitives.colors.heavySteel;

  const showTopEdge =
    perforationEdge === 'top' || perforationEdge === 'both';
  const showBottomEdge =
    perforationEdge === 'bottom' || perforationEdge === 'both';
  const hasHeader = Boolean(ticketNumber || ticketDate || shopName || headerRight);

  const topPath = useMemo(
    () => buildSerratedPath(measuredWidth, 'top'),
    [measuredWidth]
  );
  const bottomPath = useMemo(
    () => buildSerratedPath(measuredWidth, 'bottom'),
    [measuredWidth]
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== measuredWidth) {
      setMeasuredWidth(nextWidth);
    }
  };

  return (
    <View
      testID={testID}
      onLayout={handleLayout}
      style={[styles.wrapper, shadows.paper, style]}
    >
      {showTopEdge && (
        <Svg
          width={measuredWidth}
          height={TOOTH_HEIGHT}
          viewBox={`0 0 ${measuredWidth} ${TOOTH_HEIGHT}`}
          style={styles.edgeSvg}
        >
          <Path d={topPath} fill={fillBg} />
        </Svg>
      )}

      <View
        style={[
          styles.body,
          {
            backgroundColor: fillBg,
            borderLeftColor: borderEdgeColor,
            borderRightColor: borderEdgeColor,
            borderTopColor: showTopEdge ? 'transparent' : borderEdgeColor,
            borderBottomColor: showBottomEdge ? 'transparent' : borderEdgeColor,
            borderTopWidth: showTopEdge ? 0 : primitives.borderWidth.structural,
            borderBottomWidth: showBottomEdge
              ? 0
              : primitives.borderWidth.structural,
          },
        ]}
      >
        {accentStripe && (
          <View
            style={[
              styles.accentStripe,
              { backgroundColor: primitives.colors.safetySignalOrange },
            ]}
          />
        )}

        <View style={[styles.inner, contentStyle]}>
          {hasHeader && (
            <View
              style={[
                styles.header,
                { borderBottomColor: ruleColor },
              ]}
            >
              <View style={styles.headerLeft}>
                {ticketNumber ? (
                  <Text
                    style={[
                      styles.ticketNumber,
                      {
                        color: inkColor,
                        fontFamily: theme.fonts.monoBold,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {ticketNumber}
                  </Text>
                ) : null}
                {shopName ? (
                  <Text
                    style={[
                      styles.shopName,
                      {
                        color: inkColor,
                        fontFamily: theme.fonts.displayBold,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {shopName.toUpperCase()}
                  </Text>
                ) : null}
                {ticketDate ? (
                  <Text
                    style={[
                      styles.ticketDate,
                      {
                        color: mutedColor,
                        fontFamily: theme.fonts.monoMedium,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {ticketDate}
                  </Text>
                ) : null}
              </View>
              {headerRight ? (
                <View style={styles.headerRight}>{headerRight}</View>
              ) : null}
            </View>
          )}

          {children}
        </View>
      </View>

      {showBottomEdge && (
        <Svg
          width={measuredWidth}
          height={TOOTH_HEIGHT}
          viewBox={`0 0 ${measuredWidth} ${TOOTH_HEIGHT}`}
          style={styles.edgeSvg}
        >
          <Path d={bottomPath} fill={fillBg} />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  edgeSvg: {
    display: 'flex',
  },
  body: {
    borderLeftWidth: primitives.borderWidth.structural,
    borderRightWidth: primitives.borderWidth.structural,
    overflow: 'hidden',
  },
  accentStripe: {
    height: 4,
    width: '100%',
  },
  inner: {
    padding: primitives.space.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: primitives.space.md,
    paddingBottom: primitives.space.md,
    marginBottom: primitives.space.md,
    borderBottomWidth: primitives.borderWidth.structural,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  ticketNumber: {
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
  shopName: {
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: 0.4,
  },
  ticketDate: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
});

export default PerforatedTicketCard;
