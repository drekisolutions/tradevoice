import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { primitives, ThemeMode } from '../constants/theme';
import { BrandMark } from './BrandMark';
import { useTradeTheme } from './useTradeTheme';

export interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  showBrandMark?: boolean;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  variant?: 'light' | 'cab-dark';
  safeTop?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Compact industrial top bar with optional BrandMark, BarlowCondensed_800ExtraBold
 * title, optional subtitle and right action slot, and a 1.5dp galvanized hairline
 * bottom rule.
 */
export function ScreenHeader({
  title,
  subtitle,
  showBrandMark = false,
  leftAction,
  rightAction,
  variant = 'light',
  safeTop = false,
  themeMode,
  style,
  testID,
}: ScreenHeaderProps) {
  const theme = useTradeTheme(themeMode);
  const insets = useSafeAreaInsets();

  const isCabDark = variant === 'cab-dark';
  const bgColor = isCabDark
    ? primitives.colors.cabCharcoal
    : theme.colors.bgSurface;
  const titleColor = isCabDark
    ? primitives.colors.chalkWhite
    : theme.colors.textPrimary;
  const subtitleColor = isCabDark
    ? primitives.colors.brushedZinc
    : theme.colors.textMuted;
  const borderBottomColor = isCabDark
    ? primitives.colors.brushedSteel
    : theme.colors.borderDefault;

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: bgColor,
          borderBottomColor,
          paddingTop: (safeTop ? insets.top : 0) + primitives.space.md,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        <View style={styles.leftGroup}>
          {leftAction ? (
            <View style={styles.leftAction}>{leftAction}</View>
          ) : null}

          {showBrandMark ? (
            <BrandMark
              size={38}
              variant={isCabDark ? 'bare' : 'dark-tile'}
              showWordmark={!title}
              themeMode={isCabDark ? 'dark' : theme.mode}
            />
          ) : null}

          {title ? (
            <View style={styles.titleBlock}>
              <Text
                numberOfLines={1}
                style={[
                  styles.title,
                  {
                    color: titleColor,
                    fontFamily: theme.fonts.displayExtraBold,
                  },
                ]}
              >
                {title.toUpperCase()}
              </Text>
              {subtitle ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.subtitle,
                    {
                      color: subtitleColor,
                      fontFamily: theme.fonts.sansMedium,
                    },
                  ]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : subtitle ? (
            <Text
              numberOfLines={1}
              style={[
                styles.subtitleStandalone,
                {
                  color: subtitleColor,
                  fontFamily: theme.fonts.sansMedium,
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightAction ? (
          <View style={styles.rightSlot}>{rightAction}</View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: primitives.space.lg,
    paddingBottom: primitives.space.md,
    borderBottomWidth: primitives.borderWidth.structural,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.md,
    minHeight: 44,
  },
  leftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
    minWidth: 0,
  },
  leftAction: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  subtitleStandalone: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  rightSlot: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
});

export default ScreenHeader;
