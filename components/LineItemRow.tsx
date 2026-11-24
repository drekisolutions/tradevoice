import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Minus, Plus, Trash } from 'lucide-react-native';
import {
  hitTargets,
  iconSizes,
  primitives,
  ThemeMode,
} from '../constants/theme';
import { formatCents } from '../lib/invoiceMath';
import { LineItem, LineItemCategory } from '../lib/types';
import { StatusStamp } from './StatusStamp';
import { triggerHaptic, useTradeTheme } from './useTradeTheme';

export interface LineItemRowProps {
  item: LineItem;
  index?: number;
  onChange: (updated: LineItem) => void;
  onRemove: (id: string) => void;
  paperSurface?: boolean;
  themeMode?: ThemeMode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const CATEGORY_CYCLE: LineItemCategory[] = ['labor', 'parts', 'fee'];

function nextCategory(current: LineItemCategory): LineItemCategory {
  const idx = CATEGORY_CYCLE.indexOf(current);
  return CATEGORY_CYCLE[(idx + 1) % CATEGORY_CYCLE.length];
}

function formatQty(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return '1';
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '');
}

function formatCentsAsInput(cents: number): string {
  const safe = Number.isFinite(cents) && cents >= 0 ? cents : 0;
  return (safe / 100).toFixed(2);
}

/**
 * Gloved-thumb editable work-order line item with category cycle chip
 * (LABOR / PARTS / FEE), description TextInput, 56dp-friendly - / + quantity
 * stepper buttons, numeric unit price input, tabular total, and remove button.
 */
export function LineItemRow({
  item,
  index,
  onChange,
  onRemove,
  paperSurface = true,
  themeMode,
  style,
  testID,
}: LineItemRowProps) {
  // Paper tickets keep high-contrast light ink even in dark mode
  const theme = useTradeTheme(paperSurface ? 'light' : themeMode);

  const [priceText, setPriceText] = useState(() =>
    formatCentsAsInput(item.unit_price_cents)
  );
  const [priceFocused, setPriceFocused] = useState(false);

  useEffect(() => {
    if (!priceFocused) {
      setPriceText(formatCentsAsInput(item.unit_price_cents));
    }
  }, [item.unit_price_cents, priceFocused]);

  const safeQty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
  const lineTotalCents = Math.round(safeQty * Math.max(0, item.unit_price_cents));

  const handleCycleCategory = () => {
    triggerHaptic('light');
    onChange({
      ...item,
      category: nextCategory(item.category),
    });
  };

  const handleDescriptionChange = (text: string) => {
    onChange({
      ...item,
      description: text,
    });
  };

  const handleStepQuantity = (delta: number) => {
    triggerHaptic('light');
    const candidate = Number((safeQty + delta).toFixed(2));
    const minQty = safeQty < 1 ? 0.5 : 1;
    const clamped = delta < 0 ? Math.max(minQty, candidate) : Math.max(1, candidate);
    onChange({
      ...item,
      quantity: clamped,
    });
  };

  const handlePriceChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    const normalized =
      firstDot === -1
        ? cleaned
        : `${cleaned.slice(0, firstDot + 1)}${cleaned
            .slice(firstDot + 1)
            .replace(/\./g, '')}`;

    setPriceText(normalized);

    const parsed = Number.parseFloat(normalized);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onChange({
        ...item,
        unit_price_cents: Math.round(parsed * 100),
      });
    } else if (normalized === '' || normalized === '.') {
      onChange({
        ...item,
        unit_price_cents: 0,
      });
    }
  };

  const handlePriceBlur = () => {
    setPriceFocused(false);
    setPriceText(formatCentsAsInput(item.unit_price_cents));
  };

  const handleRemove = () => {
    triggerHaptic('medium');
    onRemove(item.id);
  };

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: paperSurface
            ? primitives.colors.pureWhite
            : theme.colors.bgSurface,
          borderColor: theme.colors.borderDefault,
        },
        style,
      ]}
    >
      {/* Top Row: Category Cycle Chip + Line Total + Remove */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          {typeof index === 'number' ? (
            <Text
              style={[
                styles.indexBadge,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.fonts.monoBold,
                },
              ]}
            >
              {String(index + 1).padStart(2, '0')}
            </Text>
          ) : null}

          <Pressable
            onPress={handleCycleCategory}
            hitSlop={hitTargets.defaultHitSlop}
            android_ripple={{ color: theme.colors.ripple, borderless: false }}
            accessibilityRole="button"
            accessibilityLabel={`Category ${item.category}. Tap to switch category.`}
            style={({ pressed }) => [
              styles.categoryButton,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <StatusStamp
              category={item.category}
              onPaper={paperSurface}
              themeMode={theme.mode}
            />
          </Pressable>
        </View>

        <View style={styles.topRight}>
          <Text
            style={[
              styles.lineTotal,
              {
                color: theme.colors.textPrimary,
                fontFamily: theme.fonts.monoBold,
              },
            ]}
          >
            {formatCents(lineTotalCents)}
          </Text>

          <Pressable
            onPress={handleRemove}
            hitSlop={hitTargets.defaultHitSlop}
            android_ripple={{ color: 'rgba(185, 28, 28, 0.14)', borderless: true }}
            accessibilityRole="button"
            accessibilityLabel={`Remove line item ${item.description || ''}`}
            style={({ pressed }) => [
              styles.removeButton,
              {
                backgroundColor: pressed
                  ? theme.colors.destructiveBg
                  : 'transparent',
              },
            ]}
          >
            <Trash
              size={iconSizes.sm}
              color={theme.colors.destructive}
              strokeWidth={iconSizes.strokeWidth}
            />
          </Pressable>
        </View>
      </View>

      {/* Description Input */}
      <TextInput
        value={item.description}
        onChangeText={handleDescriptionChange}
        placeholder="Work performed or parts used"
        placeholderTextColor={theme.colors.textMuted}
        multiline
        accessibilityLabel="Line item description"
        style={[
          styles.descriptionInput,
          {
            backgroundColor: paperSurface
              ? primitives.colors.workOrderCream
              : theme.colors.bgInput,
            borderColor: theme.colors.borderDefault,
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.sansMedium,
          },
        ]}
      />

      {/* Bottom Controls: 56dp Quantity Stepper + Unit Price Input */}
      <View style={styles.controlsRow}>
        <View style={styles.qtyGroup}>
          <Text
            style={[
              styles.fieldLabel,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.fonts.sansBold,
              },
            ]}
          >
            QTY
          </Text>
          <View style={styles.stepperWrap}>
            <Pressable
              onPress={() => handleStepQuantity(-1)}
              android_ripple={{ color: theme.colors.ripple, borderless: false }}
              accessibilityRole="button"
              accessibilityLabel="Decrease quantity"
              style={({ pressed }) => [
                styles.stepperBtn,
                {
                  backgroundColor: pressed
                    ? theme.colors.bgSurfaceElevated
                    : theme.colors.bgSurface,
                  borderColor: theme.colors.borderStrong,
                },
              ]}
            >
              <Minus
                size={iconSizes.sm}
                color={theme.colors.textPrimary}
                strokeWidth={iconSizes.strokeWidth}
              />
            </Pressable>

            <View
              style={[
                styles.qtyDisplay,
                {
                  backgroundColor: paperSurface
                    ? primitives.colors.workOrderCream
                    : theme.colors.bgInput,
                  borderColor: theme.colors.borderDefault,
                },
              ]}
            >
              <Text
                style={[
                  styles.qtyText,
                  {
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.monoBold,
                  },
                ]}
              >
                {formatQty(safeQty)}
              </Text>
            </View>

            <Pressable
              onPress={() => handleStepQuantity(1)}
              android_ripple={{ color: theme.colors.ripple, borderless: false }}
              accessibilityRole="button"
              accessibilityLabel="Increase quantity"
              style={({ pressed }) => [
                styles.stepperBtn,
                {
                  backgroundColor: pressed
                    ? theme.colors.bgSurfaceElevated
                    : theme.colors.bgSurface,
                  borderColor: theme.colors.borderStrong,
                },
              ]}
            >
              <Plus
                size={iconSizes.sm}
                color={theme.colors.textPrimary}
                strokeWidth={iconSizes.strokeWidth}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.priceGroup}>
          <Text
            style={[
              styles.fieldLabel,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.fonts.sansBold,
              },
            ]}
          >
            RATE / UNIT
          </Text>
          <View
            style={[
              styles.priceInputWrap,
              {
                backgroundColor: paperSurface
                  ? primitives.colors.workOrderCream
                  : theme.colors.bgInput,
                borderColor: priceFocused
                  ? theme.colors.borderFocus
                  : theme.colors.borderDefault,
              },
            ]}
          >
            <Text
              style={[
                styles.currencyPrefix,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.fonts.monoBold,
                },
              ]}
            >
              $
            </Text>
            <TextInput
              value={priceText}
              onChangeText={handlePriceChange}
              onFocus={() => setPriceFocused(true)}
              onBlur={handlePriceBlur}
              keyboardType="decimal-pad"
              selectTextOnFocus
              placeholder="0.00"
              placeholderTextColor={theme.colors.textMuted}
              accessibilityLabel="Unit price in dollars"
              style={[
                styles.priceInput,
                {
                  color: theme.colors.textPrimary,
                  fontFamily: theme.fonts.monoBold,
                },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    padding: primitives.space.md,
    gap: primitives.space.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  indexBadge: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  categoryButton: {
    minHeight: hitTargets.minCompact,
    justifyContent: 'center',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  lineTotal: {
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  removeButton: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    borderRadius: primitives.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  descriptionInput: {
    minHeight: hitTargets.minCompact,
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.sm + 2,
    fontSize: 16,
    lineHeight: 22,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: primitives.space.md,
    flexWrap: 'wrap',
  },
  qtyGroup: {
    gap: primitives.space.xs,
  },
  fieldLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  stepperBtn: {
    width: 52,
    minHeight: hitTargets.primaryButton,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyDisplay: {
    minWidth: 48,
    minHeight: hitTargets.primaryButton,
    paddingHorizontal: primitives.space.sm,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  priceGroup: {
    flex: 1,
    minWidth: 124,
    gap: primitives.space.xs,
  },
  priceInputWrap: {
    minHeight: hitTargets.primaryButton,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
  },
  currencyPrefix: {
    fontSize: 16,
    lineHeight: 22,
    marginRight: primitives.space.xs,
  },
  priceInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
});

export default LineItemRow;
