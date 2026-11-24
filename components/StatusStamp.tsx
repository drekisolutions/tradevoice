import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  CircleCheck,
  Clock,
  FilePenLine,
  Package,
  Receipt,
  TriangleExclamationPoint,
  Wrench,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import {
  iconSizes,
  InvoiceStatusKey,
  primitives,
  ThemeMode,
} from '../constants/theme';
import { LineItemCategory } from '../lib/types';
import { useTradeTheme } from './useTradeTheme';

export type StatusStampProps = (
  | { status: InvoiceStatusKey; category?: never }
  | { category: LineItemCategory; status?: never }
) & {
  size?: 'sm' | 'md';
  tilted?: boolean;
  onPaper?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const STATUS_META: Record<
  InvoiceStatusKey,
  { label: string; Icon: LucideIcon }
> = {
  draft: { label: 'DRAFT', Icon: FilePenLine },
  sent: { label: 'SENT', Icon: Clock },
  paid: { label: 'PAID', Icon: CircleCheck },
  overdue: { label: 'OVERDUE', Icon: TriangleExclamationPoint },
};

const CATEGORY_META: Record<
  LineItemCategory,
  { label: string; Icon: LucideIcon }
> = {
  labor: { label: 'LABOR', Icon: Wrench },
  parts: { label: 'PARTS', Icon: Package },
  fee: { label: 'FEE', Icon: Receipt },
};

/**
 * Industrial rubber-stamp badge for InvoiceStatus (DRAFT, SENT, PAID, OVERDUE)
 * and LineItemCategory (LABOR, PARTS, FEE). Always pairs a Lucide icon
 * (strokeWidth=2) with a high-contrast uppercase label and 1.5dp border.
 */
export function StatusStamp({
  status,
  category,
  size = 'md',
  tilted = false,
  onPaper = false,
  themeMode,
  style,
  testID,
}: StatusStampProps) {
  // Paper tickets stay Work-Order Cream in both light and dark modes, so force light stamp contrast when onPaper
  const theme = useTradeTheme(onPaper ? 'light' : themeMode);

  const tokens = status
    ? theme.colors.status[status]
    : theme.colors.lineItemCategory[category];
  const meta = status ? STATUS_META[status] : CATEGORY_META[category];
  const Icon = meta.Icon;

  const isSmall = size === 'sm';

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={meta.label}
      style={[
        styles.stamp,
        {
          backgroundColor: tokens.bg,
          borderColor: tokens.border,
          borderWidth: theme.components.statusStamp.borderWidth,
          borderRadius: theme.components.statusStamp.radius,
          paddingHorizontal: isSmall
            ? primitives.space.xs + 2
            : theme.components.statusStamp.paddingHorizontal,
          paddingVertical: isSmall ? 3 : theme.components.statusStamp.paddingVertical,
          transform: tilted ? [{ rotate: '-2deg' }] : undefined,
        },
        style,
      ]}
    >
      <Icon
        size={isSmall ? 12 : iconSizes.xs}
        color={tokens.text}
        strokeWidth={iconSizes.strokeWidth}
      />
      <Text
        style={[
          styles.label,
          {
            color: tokens.text,
            fontFamily: theme.fonts.monoBold,
            fontSize: isSmall ? 11 : 12,
            lineHeight: isSmall ? 14 : 16,
          },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: primitives.space.xs,
  },
  label: {
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
});

export default StatusStamp;
