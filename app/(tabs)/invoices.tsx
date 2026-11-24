import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  BellRing,
  ChevronRight,
  CircleCheck,
  Lock,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react-native';

import {
  EmptyWorkshopState,
  IndustrialButton,
  PerforatedTicketCard,
  QuotaFuelGauge,
  ScreenHeader,
  StatusStamp,
  triggerHaptic,
  useTradeTheme,
} from '../../components';
import {
  hitTargets,
  iconSizes,
  InvoiceStatusKey,
  layout,
  primitives,
  shadows,
} from '../../constants/theme';
import {
  computeLedgerSummary,
  formatCents,
  isInvoiceOverdue,
} from '../../lib/invoiceMath';
import { sendPaymentReminder } from '../../lib/pdfShare';
import type { Invoice, RecoveryChannel } from '../../lib/types';
import { useTradeVoiceStore } from '../../store/useTradeVoiceStore';

type FilterKey = 'all' | 'draft' | 'sent' | 'paid' | 'overdue';

const FILTER_OPTIONS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'paid', label: 'Paid' },
  { key: 'overdue', label: 'Overdue' },
];

function formatSourceTag(source: Invoice['parse_source']): string {
  switch (source) {
    case 'ai_edge':
      return 'AI';
    case 'sample':
      return 'SAMPLE';
    case 'manual':
      return 'MANUAL';
    default:
      return 'OFFLINE';
  }
}

export default function InvoicesLedgerScreen() {
  const theme = useTradeTheme();
  const router = useRouter();

  const plan = useTradeVoiceStore((state) => state.plan);
  const invoicesCreatedCount = useTradeVoiceStore(
    (state) => state.invoicesCreatedCount
  );
  const invoices = useTradeVoiceStore((state) => state.invoices);
  const businessProfile = useTradeVoiceStore((state) => state.businessProfile);
  const setInvoiceStatus = useTradeVoiceStore((state) => state.setInvoiceStatus);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [remindTarget, setRemindTarget] = useState<Invoice | null>(null);

  const summary = useMemo(() => computeLedgerSummary(invoices), [invoices]);

  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const overdue = isInvoiceOverdue(inv);
      if (activeFilter === 'draft' && inv.status !== 'draft') return false;
      if (activeFilter === 'sent' && inv.status !== 'sent') return false;
      if (activeFilter === 'paid' && inv.status !== 'paid') return false;
      if (activeFilter === 'overdue' && !overdue) return false;

      if (!query) return true;
      return (
        inv.invoice_number.toLowerCase().includes(query) ||
        inv.client_name.toLowerCase().includes(query) ||
        inv.client_phone.toLowerCase().includes(query)
      );
    });
  }, [activeFilter, invoices, searchQuery]);

  const handleAdvanceStatus = (inv: Invoice) => {
    const nextStatus = inv.status === 'draft' ? 'sent' : 'paid';
    setInvoiceStatus(inv.id, nextStatus);
    triggerHaptic('success');
  };

  const handleRemindPress = (inv: Invoice) => {
    if (plan !== 'premium') {
      triggerHaptic('medium');
      router.push('/upgrade');
      return;
    }
    triggerHaptic('light');
    setRemindTarget(inv);
  };

  const handleSendReminderChannel = async (channel: RecoveryChannel) => {
    if (!remindTarget) return;
    const target = remindTarget;
    setRemindTarget(null);
    await sendPaymentReminder(target, businessProfile, channel);
    triggerHaptic('success');
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bgCanvas }]}>
      <ScreenHeader
        safeTop
        title="Invoices"
        subtitle={`${invoices.length} work order${invoices.length === 1 ? '' : 's'}`}
        rightAction={
          <View style={styles.headerRightGroup}>
            <QuotaFuelGauge
              plan={plan}
              invoicesCreatedCount={invoicesCreatedCount}
              onPress={() => router.push('/upgrade')}
              compact
              testID="invoices-quota-gauge"
            />
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                router.push('/(tabs)');
              }}
              android_ripple={{
                color: 'rgba(255, 255, 255, 0.25)',
                borderless: false,
              }}
              accessibilityRole="button"
              accessibilityLabel="Create new invoice"
              style={({ pressed }) => [
                styles.newButton,
                {
                  backgroundColor: pressed
                    ? primitives.colors.safetyOrangeDeep
                    : primitives.colors.safetySignalOrange,
                },
              ]}
            >
              <Plus
                size={16}
                color={primitives.colors.pureWhite}
                strokeWidth={iconSizes.strokeWidth}
              />
              <Text
                style={[
                  styles.newButtonText,
                  { fontFamily: theme.fonts.displayBold },
                ]}
              >
                NEW
              </Text>
            </Pressable>
          </View>
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Live Paid / Unpaid / Overdue Summary Strip */}
          <View style={styles.summaryGrid}>
            <View
              style={[
                styles.summaryTile,
                shadows.card,
                {
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderDefault,
                  borderLeftColor: theme.colors.status.paid.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.summaryLabel,
                  {
                    color: theme.colors.status.paid.text,
                    fontFamily: theme.fonts.sansBold,
                  },
                ]}
              >
                PAID
              </Text>
              <Text
                style={[
                  styles.summaryAmount,
                  {
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.monoBold,
                  },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCents(summary.paidCents)}
              </Text>
              <Text
                style={[
                  styles.summaryCount,
                  {
                    color: theme.colors.textMuted,
                    fontFamily: theme.fonts.monoMedium,
                  },
                ]}
              >
                {summary.paidCount} ticket{summary.paidCount === 1 ? '' : 's'}
              </Text>
            </View>

            <View
              style={[
                styles.summaryTile,
                shadows.card,
                {
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderDefault,
                  borderLeftColor: theme.colors.status.sent.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.summaryLabel,
                  {
                    color: theme.colors.status.sent.text,
                    fontFamily: theme.fonts.sansBold,
                  },
                ]}
              >
                UNPAID
              </Text>
              <Text
                style={[
                  styles.summaryAmount,
                  {
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.monoBold,
                  },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCents(summary.unpaidCents)}
              </Text>
              <Text
                style={[
                  styles.summaryCount,
                  {
                    color: theme.colors.textMuted,
                    fontFamily: theme.fonts.monoMedium,
                  },
                ]}
              >
                {summary.unpaidCount} open
              </Text>
            </View>

            <View
              style={[
                styles.summaryTile,
                shadows.card,
                {
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderDefault,
                  borderLeftColor: theme.colors.status.overdue.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.summaryLabel,
                  {
                    color: theme.colors.status.overdue.text,
                    fontFamily: theme.fonts.sansBold,
                  },
                ]}
              >
                OVERDUE
              </Text>
              <Text
                style={[
                  styles.summaryAmount,
                  {
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.monoBold,
                  },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCents(summary.overdueCents)}
              </Text>
              <Text
                style={[
                  styles.summaryCount,
                  {
                    color: theme.colors.textMuted,
                    fontFamily: theme.fonts.monoMedium,
                  },
                ]}
              >
                {summary.overdueCount} past due
              </Text>
            </View>
          </View>

          {/* Search Bar + Filter Chips */}
          {invoices.length > 0 ? (
            <View style={styles.controlsBlock}>
              <View
                style={[
                  styles.searchWrap,
                  {
                    backgroundColor: theme.colors.bgInput,
                    borderColor: theme.colors.borderDefault,
                  },
                ]}
              >
                <Search
                  size={iconSizes.sm}
                  color={theme.colors.textMuted}
                  strokeWidth={iconSizes.strokeWidth}
                />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search client or #2026-..."
                  placeholderTextColor={theme.colors.textMuted}
                  accessibilityLabel="Search invoices"
                  style={[
                    styles.searchInput,
                    {
                      color: theme.colors.textPrimary,
                      fontFamily: theme.fonts.sansMedium,
                    },
                  ]}
                />
                {searchQuery.length > 0 ? (
                  <Pressable
                    onPress={() => setSearchQuery('')}
                    hitSlop={hitTargets.defaultHitSlop}
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    style={styles.searchClearBtn}
                  >
                    <X
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {FILTER_OPTIONS.map((opt) => {
                  const active = activeFilter === opt.key;
                  const activeBg =
                    theme.mode === 'dark'
                      ? primitives.colors.highVisOrange
                      : primitives.colors.castIronInk;
                  const activeText =
                    theme.mode === 'dark'
                      ? primitives.colors.castIronInk
                      : primitives.colors.pureWhite;

                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        triggerHaptic('light');
                        setActiveFilter(opt.key);
                      }}
                      android_ripple={{
                        color: theme.colors.ripple,
                        borderless: false,
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? activeBg
                            : theme.colors.bgSurface,
                          borderColor: active
                            ? activeBg
                            : theme.colors.borderDefault,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          {
                            color: active
                              ? activeText
                              : theme.colors.textPrimary,
                            fontFamily: theme.fonts.sansBold,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Empty State or Ticket Ledger Rows */}
          {invoices.length === 0 ? (
            <EmptyWorkshopState
              variant="invoices"
              title="No Work Orders Yet"
              description="No work orders yet. Tap the orange mic to speak your first 20-second invoice."
              actionLabel="Dictate First Invoice"
              actionIcon={Mic}
              onAction={() => router.push('/(tabs)')}
              testID="invoices-empty-state"
            />
          ) : filteredInvoices.length === 0 ? (
            <EmptyWorkshopState
              variant="invoices"
              title="No Matching Invoices"
              description="Try clearing your search term or switching status filters."
              actionLabel="Show All Invoices"
              onAction={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
            />
          ) : (
            <View style={styles.listWrap}>
              {filteredInvoices.map((inv) => {
                const overdue = isInvoiceOverdue(inv);
                const displayStatus: InvoiceStatusKey = overdue
                  ? 'overdue'
                  : inv.status;
                const statusBarColor = theme.colors.status[displayStatus].border;
                const canAdvance = inv.status !== 'paid';
                const canRemind = inv.status === 'sent';

                return (
                  <Pressable
                    key={inv.id}
                    onPress={() => {
                      triggerHaptic('light');
                      router.push(`/invoice/${inv.id}`);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Invoice ${inv.invoice_number} for ${inv.client_name}, ${formatCents(inv.total_cents)}`}
                  >
                    <PerforatedTicketCard
                      perforationEdge="bottom"
                      accentStripe={false}
                      surface="paper"
                      contentStyle={styles.ticketContent}
                    >
                      <View style={styles.rowBody}>
                        <View
                          style={[
                            styles.leftStatusStripe,
                            { backgroundColor: statusBarColor },
                          ]}
                        />

                        <View style={styles.rowMain}>
                          <View style={styles.rowTop}>
                            <View style={styles.rowIdGroup}>
                              <Text
                                style={[
                                  styles.invoiceNum,
                                  { fontFamily: theme.fonts.monoBold },
                                ]}
                              >
                                {inv.invoice_number}
                              </Text>
                              <View style={styles.sourcePill}>
                                <Text
                                  style={[
                                    styles.sourcePillText,
                                    { fontFamily: theme.fonts.monoMedium },
                                  ]}
                                >
                                  {formatSourceTag(inv.parse_source)}
                                </Text>
                              </View>
                            </View>

                            <StatusStamp
                              status={displayStatus}
                              size="sm"
                              onPaper
                            />
                          </View>

                          <View style={styles.rowMiddle}>
                            <View style={styles.clientBlock}>
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.clientName,
                                  { fontFamily: theme.fonts.sansBold },
                                ]}
                              >
                                {inv.client_name || 'Valued Customer'}
                              </Text>
                              <Text
                                style={[
                                  styles.dateMeta,
                                  { fontFamily: theme.fonts.monoMedium },
                                ]}
                              >
                                Due {inv.due_date || 'N/A'} •{' '}
                                {inv.line_items.length} item
                                {inv.line_items.length === 1 ? '' : 's'}
                              </Text>
                            </View>

                            <View style={styles.amountBlock}>
                              <Text
                                style={[
                                  styles.totalText,
                                  { fontFamily: theme.fonts.monoBold },
                                ]}
                              >
                                {formatCents(inv.total_cents)}
                              </Text>
                              <ChevronRight
                                size={18}
                                color={primitives.colors.mutedStone}
                                strokeWidth={iconSizes.strokeWidth}
                              />
                            </View>
                          </View>

                          {/* 1-Tap Status Progression + Remind Actions */}
                          {canAdvance || canRemind ? (
                            <View style={styles.rowActions}>
                              {canAdvance ? (
                                <Pressable
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    handleAdvanceStatus(inv);
                                  }}
                                  android_ripple={{
                                    color: 'rgba(24, 22, 20, 0.12)',
                                    borderless: false,
                                  }}
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    inv.status === 'draft'
                                      ? `Mark ${inv.invoice_number} as sent`
                                      : `Mark ${inv.invoice_number} as paid`
                                  }
                                  style={({ pressed }) => [
                                    styles.rowActionBtn,
                                    {
                                      backgroundColor: pressed
                                        ? primitives.colors.cabConcrete
                                        : primitives.colors.pureWhite,
                                      borderColor:
                                        inv.status === 'sent'
                                          ? primitives.colors.paidGreen
                                          : primitives.colors.castIronInk,
                                    },
                                  ]}
                                >
                                  <CircleCheck
                                    size={15}
                                    color={
                                      inv.status === 'sent'
                                        ? primitives.colors.paidGreen
                                        : primitives.colors.castIronInk
                                    }
                                    strokeWidth={iconSizes.strokeWidth}
                                  />
                                  <Text
                                    style={[
                                      styles.rowActionText,
                                      {
                                        color:
                                          inv.status === 'sent'
                                            ? primitives.colors.paidGreen
                                            : primitives.colors.castIronInk,
                                        fontFamily: theme.fonts.sansBold,
                                      },
                                    ]}
                                  >
                                    {inv.status === 'draft'
                                      ? 'Mark Sent'
                                      : 'Mark Paid'}
                                  </Text>
                                </Pressable>
                              ) : null}

                              {canRemind ? (
                                <Pressable
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    handleRemindPress(inv);
                                  }}
                                  android_ripple={{
                                    color: 'rgba(234, 88, 12, 0.16)',
                                    borderless: false,
                                  }}
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    plan === 'premium'
                                      ? `Send payment reminder for ${inv.invoice_number}`
                                      : `Upgrade to Pro to send payment reminders`
                                  }
                                  style={({ pressed }) => [
                                    styles.rowActionBtn,
                                    {
                                      backgroundColor: pressed
                                        ? primitives.colors.orangeWashLight
                                        : primitives.colors.orangeWashLight,
                                      borderColor:
                                        primitives.colors.safetyOrangeDeep,
                                    },
                                  ]}
                                >
                                  {plan === 'premium' ? (
                                    <BellRing
                                      size={15}
                                      color={primitives.colors.safetyOrangeDeep}
                                      strokeWidth={iconSizes.strokeWidth}
                                    />
                                  ) : (
                                    <Lock
                                      size={14}
                                      color={primitives.colors.safetyOrangeDeep}
                                      strokeWidth={iconSizes.strokeWidth}
                                    />
                                  )}
                                  <Text
                                    style={[
                                      styles.rowActionText,
                                      {
                                        color:
                                          primitives.colors.safetyOrangeDeep,
                                        fontFamily: theme.fonts.sansBold,
                                      },
                                    ]}
                                  >
                                    {plan === 'premium'
                                      ? 'Remind'
                                      : 'Remind (Pro)'}
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </PerforatedTicketCard>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Payment Reminder Channel Picker Modal (Pro users) */}
      <Modal
        visible={Boolean(remindTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRemindTarget(null)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: theme.colors.scrimModal },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              shadows.paper,
              {
                backgroundColor: theme.colors.bgSurface,
                borderColor: theme.colors.borderStrong,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  {
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.displayBold,
                  },
                ]}
              >
                SEND PAYMENT REMINDER
              </Text>
              <Pressable
                onPress={() => setRemindTarget(null)}
                hitSlop={hitTargets.defaultHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Close reminder modal"
                style={styles.modalCloseBtn}
              >
                <X
                  size={20}
                  color={theme.colors.textMuted}
                  strokeWidth={iconSizes.strokeWidth}
                />
              </Pressable>
            </View>

            {remindTarget ? (
              <Text
                style={[
                  styles.modalSub,
                  {
                    color: theme.colors.textSecondary,
                    fontFamily: theme.fonts.sansMedium,
                  },
                ]}
              >
                {remindTarget.invoice_number} •{' '}
                {remindTarget.client_name || 'Customer'} •{' '}
                {formatCents(remindTarget.total_cents)}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <IndustrialButton
                label="Remind via Text (SMS)"
                onPress={() => void handleSendReminderChannel('sms')}
                variant="sms"
                icon={MessageSquare}
                fullWidth
              />
              <IndustrialButton
                label="Remind via WhatsApp"
                onPress={() => void handleSendReminderChannel('whatsapp')}
                variant="whatsapp"
                icon={Send}
                fullWidth
              />
              <IndustrialButton
                label="Cancel"
                onPress={() => setRemindTarget(null)}
                variant="secondary"
                uppercase={false}
                fullWidth
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  newButton: {
    minHeight: 40,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newButtonText: {
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: 0.6,
    color: primitives.colors.pureWhite,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.lg,
    paddingBottom: primitives.space['3xl'],
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    gap: primitives.space.lg,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  summaryTile: {
    flex: 1,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    borderLeftWidth: 4,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.md,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
  },
  summaryAmount: {
    fontSize: 18,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  summaryCount: {
    fontSize: 11,
    lineHeight: 14,
  },
  controlsBlock: {
    gap: primitives.space.md,
  },
  searchWrap: {
    minHeight: hitTargets.primaryButton,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    paddingHorizontal: primitives.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 0,
  },
  searchClearBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  filterRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.lg,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 14,
    lineHeight: 18,
  },
  listWrap: {
    gap: primitives.space.md,
  },
  ticketContent: {
    padding: primitives.space.md,
  },
  rowBody: {
    flexDirection: 'row',
    gap: primitives.space.md,
  },
  leftStatusStripe: {
    width: 4,
    borderRadius: primitives.radii.xs,
  },
  rowMain: {
    flex: 1,
    gap: primitives.space.sm,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  rowIdGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  invoiceNum: {
    fontSize: 15,
    lineHeight: 20,
    color: primitives.colors.castIronInk,
    fontVariant: ['tabular-nums'],
  },
  sourcePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: primitives.radii.xs,
    backgroundColor: primitives.colors.cabConcrete,
    borderWidth: primitives.borderWidth.hairline,
    borderColor: primitives.colors.galvanizedSteel,
  },
  sourcePillText: {
    fontSize: 10,
    lineHeight: 12,
    color: primitives.colors.mutedStone,
  },
  rowMiddle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.md,
  },
  clientBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  clientName: {
    fontSize: 18,
    lineHeight: 24,
    color: primitives.colors.castIronInk,
  },
  dateMeta: {
    fontSize: 12,
    lineHeight: 16,
    color: primitives.colors.mutedStone,
    fontVariant: ['tabular-nums'],
  },
  amountBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  totalText: {
    fontSize: 18,
    lineHeight: 24,
    color: primitives.colors.castIronInk,
    fontVariant: ['tabular-nums'],
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.space.sm,
    paddingTop: primitives.space.xs,
    borderTopWidth: primitives.borderWidth.hairline,
    borderTopColor: primitives.colors.galvanizedSteel,
  },
  rowActionBtn: {
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs + 2,
  },
  rowActionText: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: primitives.space.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.xl,
    gap: primitives.space.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.4,
  },
  modalCloseBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSub: {
    fontSize: 15,
    lineHeight: 22,
  },
  modalActions: {
    gap: primitives.space.sm,
    marginTop: primitives.space.xs,
  },
});

