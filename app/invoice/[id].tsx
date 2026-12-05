import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BellRing,
  Calendar,
  Check,
  FileText,
  Lock,
  MessageSquare,
  PenLine,
  Phone,
  Plus,
  Send,
  Trash,
  User,
  X,
} from 'lucide-react-native';

import {
  EmptyWorkshopState,
  IndustrialButton,
  LineItemRow,
  PerforatedTicketCard,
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
import { confirmAction, showAlert } from '../../lib/confirm';
import { confirmSentAfterCompose } from '../../lib/sendStatus';
import {
  calculateInvoiceTotals,
  formatCents,
  isInvoiceOverdue,
} from '../../lib/invoiceMath';
import {
  exportAndShareInvoicePdf,
  sendInvoiceViaSms,
  sendInvoiceViaWhatsApp,
  sendPaymentReminder,
} from '../../lib/pdfShare';
import type {
  InvoiceStatus,
  LineItem,
  RecoveryChannel,
} from '../../lib/types';
import { useTradeVoiceStore } from '../../store/useTradeVoiceStore';

const STATUS_CHOICES: ReadonlyArray<{ key: InvoiceStatus; label: string }> = [
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'paid', label: 'Paid' },
];

function formatQty(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return '1';
  return Number.isInteger(qty)
    ? String(qty)
    : qty.toFixed(2).replace(/\.?0+$/, '');
}

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme();

  const plan = useTradeVoiceStore((state) => state.plan);
  const invoices = useTradeVoiceStore((state) => state.invoices);
  const businessProfile = useTradeVoiceStore((state) => state.businessProfile);
  const updateInvoice = useTradeVoiceStore((state) => state.updateInvoice);
  const setInvoiceStatus = useTradeVoiceStore((state) => state.setInvoiceStatus);
  const deleteInvoice = useTradeVoiceStore((state) => state.deleteInvoice);

  const invoice = useMemo(
    () => invoices.find((inv) => inv.id === id),
    [id, invoices]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [jobSummary, setJobSummary] = useState('');
  const [editItems, setEditItems] = useState<LineItem[]>([]);
  const [busyChannel, setBusyChannel] = useState<
    'pdf' | 'sms' | 'whatsapp' | null
  >(null);
  const [remindModalOpen, setRemindModalOpen] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    setClientName(invoice.client_name);
    setClientPhone(invoice.client_phone);
    setDueDate(invoice.due_date);
    setJobSummary(invoice.job_summary);
    setEditItems(invoice.line_items);
  }, [invoice]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/invoices');
    }
  };

  if (!invoice) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.bgCanvas }]}>
        <ScreenHeader
          safeTop
          title="Work Order"
          leftAction={
            <Pressable
              onPress={handleBack}
              hitSlop={hitTargets.defaultHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backBtn}
            >
              <ArrowLeft
                size={iconSizes.md}
                color={theme.colors.textPrimary}
                strokeWidth={iconSizes.strokeWidth}
              />
            </Pressable>
          }
        />
        <View style={styles.notFoundWrap}>
          <EmptyWorkshopState
            variant="invoices"
            title="Ticket Not Found"
            description="This invoice may have been deleted or has not synced yet."
            actionLabel="Back to Invoices"
            onAction={() => router.replace('/(tabs)/invoices')}
          />
        </View>
      </View>
    );
  }

  const overdue = isInvoiceOverdue(invoice);
  const displayStatus: InvoiceStatusKey = overdue ? 'overdue' : invoice.status;

  const liveTotals = isEditing
    ? calculateInvoiceTotals(editItems, invoice.tax_rate_percent)
    : {
        subtotalCents: invoice.subtotal_cents,
        taxCents: invoice.tax_cents,
        totalCents: invoice.total_cents,
      };

  const handleSaveEdits = () => {
    const cleanItems = editItems.filter(
      (item) => item.description.trim() || item.unit_price_cents > 0
    );
    if (cleanItems.length === 0) {
      triggerHaptic('error');
      showAlert(
        'Line Items Required',
        'Keep at least one line item on this work order.'
      );
      return;
    }

    updateInvoice(invoice.id, {
      client_name: clientName.trim() || 'Valued Customer',
      client_phone: clientPhone.trim(),
      due_date: dueDate.trim() || invoice.due_date,
      job_summary: jobSummary.trim(),
      line_items: cleanItems,
    });
    setIsEditing(false);
    triggerHaptic('success');
  };

  const handleCancelEdits = () => {
    setClientName(invoice.client_name);
    setClientPhone(invoice.client_phone);
    setDueDate(invoice.due_date);
    setJobSummary(invoice.job_summary);
    setEditItems(invoice.line_items);
    setIsEditing(false);
  };

  const handleAddEditItem = () => {
    triggerHaptic('light');
    setEditItems((prev) => [
      ...prev,
      {
        id: `edit-${Date.now()}-${prev.length}`,
        description: '',
        category: 'parts',
        quantity: 1,
        unit_price_cents: 0,
      },
    ]);
  };

  const handleStatusSelect = (nextStatus: InvoiceStatus) => {
    if (nextStatus === invoice.status) return;
    setInvoiceStatus(invoice.id, nextStatus);
    triggerHaptic('success');
  };

  const handleSharePdf = async () => {
    setBusyChannel('pdf');
    try {
      const res = await exportAndShareInvoicePdf(invoice, businessProfile);
      if (res.ok) triggerHaptic('success');
    } finally {
      setBusyChannel(null);
    }
  };

  const handleShareSms = async () => {
    setBusyChannel('sms');
    try {
      const res = await sendInvoiceViaSms(invoice, businessProfile);
      if (res.ok) {
        triggerHaptic('success');
        setBusyChannel(null);
        const nextStatus = await confirmSentAfterCompose(invoice.invoice_number, res, invoice.status);
        if (nextStatus) setInvoiceStatus(invoice.id, nextStatus);
      }
    } finally {
      setBusyChannel(null);
    }
  };

  const handleShareWhatsApp = async () => {
    setBusyChannel('whatsapp');
    try {
      const res = await sendInvoiceViaWhatsApp(invoice, businessProfile);
      if (res.ok) {
        triggerHaptic('success');
        setBusyChannel(null);
        const nextStatus = await confirmSentAfterCompose(invoice.invoice_number, res, invoice.status);
        if (nextStatus) setInvoiceStatus(invoice.id, nextStatus);
      }
    } finally {
      setBusyChannel(null);
    }
  };

  const handleRemind = () => {
    if (plan !== 'premium') {
      triggerHaptic('medium');
      router.push('/upgrade');
      return;
    }
    triggerHaptic('light');
    setRemindModalOpen(true);
  };

  const handleSendReminderChannel = async (channel: RecoveryChannel) => {
    setRemindModalOpen(false);
    await sendPaymentReminder(invoice, businessProfile, channel);
    triggerHaptic('success');
  };

  const handleDelete = async () => {
    const confirmed = await confirmAction(
      'Delete Work Order',
      `Delete invoice ${invoice.invoice_number} for ${invoice.client_name || 'this customer'}? This cannot be undone.`,
      'Delete',
      true
    );
    if (!confirmed) return;

    deleteInvoice(invoice.id);
    triggerHaptic('medium');
    router.replace('/(tabs)/invoices');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.colors.bgCanvas }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        safeTop
        title={invoice.invoice_number}
        subtitle={invoice.client_name || 'Work Order'}
        leftAction={
          <Pressable
            onPress={handleBack}
            hitSlop={hitTargets.defaultHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Back to invoices"
            style={styles.backBtn}
          >
            <ArrowLeft
              size={iconSizes.md}
              color={theme.colors.textPrimary}
              strokeWidth={iconSizes.strokeWidth}
            />
          </Pressable>
        }
        rightAction={<StatusStamp status={displayStatus} tilted />}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Status Selector Pills */}
          <View
            style={[
              styles.statusBarCard,
              shadows.card,
              {
                backgroundColor: theme.colors.bgSurface,
                borderColor: theme.colors.borderDefault,
              },
            ]}
          >
            <Text
              style={[
                styles.cardSectionLabel,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.fonts.sansBold,
                },
              ]}
            >
              TICKET STATUS
            </Text>
            <View style={styles.statusPillsRow}>
              {STATUS_CHOICES.map((choice) => {
                const active = invoice.status === choice.key;
                const statusColors = theme.colors.status[choice.key];
                return (
                  <Pressable
                    key={choice.key}
                    onPress={() => handleStatusSelect(choice.key)}
                    android_ripple={{
                      color: theme.colors.ripple,
                      borderless: false,
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: active
                          ? statusColors.bg
                          : theme.colors.bgInput,
                        borderColor: active
                          ? statusColors.border
                          : theme.colors.borderDefault,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        {
                          color: active
                            ? statusColors.text
                            : theme.colors.textSecondary,
                          fontFamily: theme.fonts.sansBold,
                        },
                      ]}
                    >
                      {choice.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Physical Shop-Ticket Paper Card */}
          <PerforatedTicketCard
            ticketNumber={invoice.invoice_number}
            shopName={businessProfile.trade_name || 'WORKVOICE SHOP'}
            ticketDate={`ISSUED ${invoice.created_at.slice(0, 10)}`}
            surface="paper"
            headerRight={
              <Pressable
                onPress={isEditing ? handleSaveEdits : () => setIsEditing(true)}
                hitSlop={hitTargets.defaultHitSlop}
                accessibilityRole="button"
                accessibilityLabel={
                  isEditing ? 'Save ticket edits' : 'Edit work order'
                }
                style={[
                  styles.editToggleBtn,
                  {
                    backgroundColor: isEditing
                      ? primitives.colors.safetySignalOrange
                      : primitives.colors.pureWhite,
                    borderColor: isEditing
                      ? primitives.colors.safetyOrangeDeep
                      : primitives.colors.heavySteel,
                  },
                ]}
              >
                {isEditing ? (
                  <Check
                    size={15}
                    color={primitives.colors.pureWhite}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                ) : (
                  <PenLine
                    size={15}
                    color={primitives.colors.castIronInk}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                )}
                <Text
                  style={[
                    styles.editToggleText,
                    {
                      color: isEditing
                        ? primitives.colors.pureWhite
                        : primitives.colors.castIronInk,
                      fontFamily: theme.fonts.sansBold,
                    },
                  ]}
                >
                  {isEditing ? 'Save' : 'Edit'}
                </Text>
              </Pressable>
            }
          >
            {isEditing ? (
              <View style={styles.editForm}>
                <View style={styles.paperFieldGroup}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    CUSTOMER NAME
                  </Text>
                  <View style={styles.paperInputWrap}>
                    <User
                      size={iconSizes.sm}
                      color={primitives.colors.mutedStone}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={clientName}
                      onChangeText={setClientName}
                      placeholder="Customer name"
                      placeholderTextColor={primitives.colors.weatheredZinc}
                      style={[
                        styles.paperInput,
                        { fontFamily: theme.fonts.sansSemiBold },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.paperFieldGroup}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    CUSTOMER PHONE
                  </Text>
                  <View style={styles.paperInputWrap}>
                    <Phone
                      size={iconSizes.sm}
                      color={primitives.colors.mutedStone}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={clientPhone}
                      onChangeText={setClientPhone}
                      keyboardType="phone-pad"
                      placeholder="(555) 234-5678"
                      placeholderTextColor={primitives.colors.weatheredZinc}
                      style={[
                        styles.paperInput,
                        { fontFamily: theme.fonts.monoMedium },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.paperFieldGroup}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    DUE DATE (YYYY-MM-DD)
                  </Text>
                  <View style={styles.paperInputWrap}>
                    <Calendar
                      size={iconSizes.sm}
                      color={primitives.colors.mutedStone}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={dueDate}
                      onChangeText={setDueDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={primitives.colors.weatheredZinc}
                      style={[
                        styles.paperInput,
                        { fontFamily: theme.fonts.monoMedium },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.paperFieldGroup}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    WORK NOTES
                  </Text>
                  <TextInput
                    value={jobSummary}
                    onChangeText={setJobSummary}
                    multiline
                    placeholder="Notes or spoken summary"
                    placeholderTextColor={primitives.colors.weatheredZinc}
                    style={[
                      styles.notesInput,
                      { fontFamily: theme.fonts.sansRegular },
                    ]}
                  />
                </View>

                <View style={styles.editItemsSection}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    LINE ITEMS ({editItems.length})
                  </Text>
                  {editItems.map((item, idx) => (
                    <LineItemRow
                      key={item.id}
                      item={item}
                      index={idx}
                      paperSurface
                      onChange={(updated) =>
                        setEditItems((prev) =>
                          prev.map((row) =>
                            row.id === updated.id ? updated : row
                          )
                        )
                      }
                      onRemove={(removeId) =>
                        setEditItems((prev) =>
                          prev.filter((row) => row.id !== removeId)
                        )
                      }
                    />
                  ))}
                  <IndustrialButton
                    label="Add Line Item"
                    onPress={handleAddEditItem}
                    variant="secondary"
                    icon={Plus}
                    uppercase={false}
                    fullWidth
                    themeMode="light"
                  />
                </View>

                <View style={styles.editFooterBtns}>
                  <View style={styles.editBtnHalf}>
                    <IndustrialButton
                      label="Cancel"
                      onPress={handleCancelEdits}
                      variant="secondary"
                      uppercase={false}
                      fullWidth
                      themeMode="light"
                    />
                  </View>
                  <View style={styles.editBtnHalf}>
                    <IndustrialButton
                      label="Save Changes"
                      onPress={handleSaveEdits}
                      variant="primary"
                      icon={Check}
                      uppercase={false}
                      fullWidth
                      themeMode="light"
                    />
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.viewTicketBody}>
                {/* Customer Block */}
                <View style={styles.customerStrip}>
                  <View style={styles.customerInfo}>
                    <Text
                      style={[
                        styles.paperLabel,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      BILL TO
                    </Text>
                    <Text
                      style={[
                        styles.customerNameText,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      {invoice.client_name || 'Valued Customer'}
                    </Text>
                    {invoice.client_phone ? (
                      <Text
                        style={[
                          styles.customerPhoneText,
                          { fontFamily: theme.fonts.monoMedium },
                        ]}
                      >
                        {invoice.client_phone}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.dueBlock}>
                    <Text
                      style={[
                        styles.paperLabel,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      DUE DATE
                    </Text>
                    <Text
                      style={[
                        styles.dueDateValue,
                        {
                          color: overdue
                            ? primitives.colors.overdueCrimson
                            : primitives.colors.castIronInk,
                          fontFamily: theme.fonts.monoBold,
                        },
                      ]}
                    >
                      {invoice.due_date || 'Upon Receipt'}
                    </Text>
                  </View>
                </View>

                {invoice.job_summary ? (
                  <View style={styles.summaryBox}>
                    <Text
                      style={[
                        styles.paperLabel,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      JOB NOTES
                    </Text>
                    <Text
                      style={[
                        styles.summaryText,
                        { fontFamily: theme.fonts.sansRegular },
                      ]}
                    >
                      {invoice.job_summary}
                    </Text>
                  </View>
                ) : null}

                {/* Itemized Rows */}
                <View style={styles.lineRowsWrap}>
                  {invoice.line_items.map((item) => {
                    const qty =
                      Number.isFinite(item.quantity) && item.quantity > 0
                        ? item.quantity
                        : 1;
                    const rowTotal = Math.round(qty * item.unit_price_cents);
                    return (
                      <View key={item.id} style={styles.viewLineRow}>
                        <View style={styles.viewLineLeft}>
                          <StatusStamp
                            category={item.category}
                            size="sm"
                            onPaper
                          />
                          <Text
                            style={[
                              styles.viewLineDesc,
                              { fontFamily: theme.fonts.sansSemiBold },
                            ]}
                          >
                            {item.description || 'Service Item'}
                          </Text>
                          <Text
                            style={[
                              styles.viewLineMath,
                              { fontFamily: theme.fonts.monoMedium },
                            ]}
                          >
                            {formatQty(qty)} ×{' '}
                            {formatCents(item.unit_price_cents)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.viewLineAmount,
                            { fontFamily: theme.fonts.monoBold },
                          ]}
                        >
                          {formatCents(rowTotal)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Totals Ledger */}
            <View style={styles.totalsCard}>
              <View style={styles.totalRow}>
                <Text
                  style={[
                    styles.totalLabel,
                    { fontFamily: theme.fonts.sansMedium },
                  ]}
                >
                  Subtotal
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { fontFamily: theme.fonts.monoMedium },
                  ]}
                >
                  {formatCents(liveTotals.subtotalCents)}
                </Text>
              </View>

              <View style={styles.totalRow}>
                <Text
                  style={[
                    styles.totalLabel,
                    { fontFamily: theme.fonts.sansMedium },
                  ]}
                >
                  Tax ({invoice.tax_rate_percent || 0}%)
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { fontFamily: theme.fonts.monoMedium },
                  ]}
                >
                  {formatCents(liveTotals.taxCents)}
                </Text>
              </View>

              <View style={styles.grandTotalRow}>
                <Text
                  style={[
                    styles.grandTotalLabel,
                    { fontFamily: theme.fonts.displayExtraBold },
                  ]}
                >
                  TOTAL DUE
                </Text>
                <Text
                  style={[
                    styles.grandTotalValue,
                    { fontFamily: theme.fonts.monoBold },
                  ]}
                >
                  {formatCents(liveTotals.totalCents)}
                </Text>
              </View>
            </View>
          </PerforatedTicketCard>

          {/* Delete Work Order */}
          <IndustrialButton
            label="Delete Work Order"
            onPress={() => void handleDelete()}
            variant="danger"
            icon={Trash}
            uppercase={false}
            fullWidth
            testID="delete-invoice-button"
          />
        </View>
      </ScrollView>

      {/* Sticky Safe-Area Bottom Action Dock */}
      <View
        style={[
          styles.bottomDock,
          shadows.dock,
          {
            backgroundColor: theme.colors.bgSurface,
            borderTopColor: theme.colors.borderDefault,
            paddingBottom: Math.max(insets.bottom, primitives.space.md),
          },
        ]}
      >
        <View style={styles.dockInner}>
          <View style={styles.dockRow}>
            <View style={styles.dockBtnPrimary}>
              <IndustrialButton
                label="Share PDF"
                onPress={() => void handleSharePdf()}
                variant="primary"
                icon={FileText}
                loading={busyChannel === 'pdf'}
                disabled={busyChannel !== null && busyChannel !== 'pdf'}
                fullWidth
              />
            </View>
            <View style={styles.dockBtn}>
              <IndustrialButton
                label="SMS"
                onPress={() => void handleShareSms()}
                variant="sms"
                icon={MessageSquare}
                loading={busyChannel === 'sms'}
                disabled={busyChannel !== null && busyChannel !== 'sms'}
                fullWidth
              />
            </View>
            <View style={styles.dockBtn}>
              <IndustrialButton
                label="WhatsApp"
                onPress={() => void handleShareWhatsApp()}
                variant="whatsapp"
                icon={Send}
                loading={busyChannel === 'whatsapp'}
                disabled={busyChannel !== null && busyChannel !== 'whatsapp'}
                fullWidth
              />
            </View>
          </View>

          {invoice.status !== 'paid' ? (
            <IndustrialButton
              label={
                plan === 'premium'
                  ? 'Send Payment Reminder'
                  : 'Send Payment Reminder (Pro)'
              }
              onPress={handleRemind}
              variant="secondary"
              icon={plan === 'premium' ? BellRing : Lock}
              uppercase={false}
              fullWidth
            />
          ) : null}
        </View>
      </View>

      {/* Payment Reminder Channel Modal */}
      <Modal
        visible={remindModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRemindModalOpen(false)}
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
                onPress={() => setRemindModalOpen(false)}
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

            <Text
              style={[
                styles.modalSub,
                {
                  color: theme.colors.textSecondary,
                  fontFamily: theme.fonts.sansMedium,
                },
              ]}
            >
              {invoice.invoice_number} •{' '}
              {invoice.client_name || 'Customer'} •{' '}
              {formatCents(invoice.total_cents)}
            </Text>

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
                onPress={() => setRemindModalOpen(false)}
                variant="secondary"
                uppercase={false}
                fullWidth
              />
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  notFoundWrap: {
    flex: 1,
    padding: layout.screenPaddingX,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.lg,
    paddingBottom: primitives.space['2xl'],
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    gap: primitives.space.lg,
  },
  statusBarCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.md,
    gap: primitives.space.sm,
  },
  cardSectionLabel: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.7,
  },
  statusPillsRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  statusPill: {
    flex: 1,
    minHeight: hitTargets.minCompact,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    fontSize: 14,
    lineHeight: 18,
  },
  editToggleBtn: {
    minHeight: 40,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editToggleText: {
    fontSize: 13,
    lineHeight: 18,
  },
  viewTicketBody: {
    gap: primitives.space.md,
    marginBottom: primitives.space.lg,
  },
  customerStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: primitives.space.md,
    paddingBottom: primitives.space.md,
    borderBottomWidth: primitives.borderWidth.hairline,
    borderBottomColor: primitives.colors.galvanizedSteel,
  },
  customerInfo: {
    flex: 1,
    gap: 2,
  },
  customerNameText: {
    fontSize: 20,
    lineHeight: 26,
    color: primitives.colors.castIronInk,
  },
  customerPhoneText: {
    fontSize: 14,
    lineHeight: 20,
    color: primitives.colors.slateStone,
    fontVariant: ['tabular-nums'],
  },
  dueBlock: {
    alignItems: 'flex-end',
    gap: 2,
  },
  dueDateValue: {
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  summaryBox: {
    backgroundColor: primitives.colors.pureWhite,
    borderColor: primitives.colors.galvanizedSteel,
    borderWidth: primitives.borderWidth.hairline,
    borderLeftWidth: 4,
    borderLeftColor: primitives.colors.safetySignalOrange,
    borderRadius: primitives.radii.xs,
    padding: primitives.space.md,
    gap: 4,
  },
  summaryText: {
    fontSize: 14,
    lineHeight: 20,
    color: primitives.colors.slateStone,
  },
  lineRowsWrap: {
    gap: primitives.space.sm,
  },
  viewLineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: primitives.space.md,
    backgroundColor: primitives.colors.pureWhite,
    borderColor: primitives.colors.galvanizedSteel,
    borderWidth: primitives.borderWidth.hairline,
    borderRadius: primitives.radii.sm,
    padding: primitives.space.md,
  },
  viewLineLeft: {
    flex: 1,
    gap: 4,
  },
  viewLineDesc: {
    fontSize: 16,
    lineHeight: 22,
    color: primitives.colors.castIronInk,
  },
  viewLineMath: {
    fontSize: 13,
    lineHeight: 18,
    color: primitives.colors.mutedStone,
    fontVariant: ['tabular-nums'],
  },
  viewLineAmount: {
    fontSize: 16,
    lineHeight: 22,
    color: primitives.colors.castIronInk,
    fontVariant: ['tabular-nums'],
  },
  editForm: {
    gap: primitives.space.md,
    marginBottom: primitives.space.lg,
  },
  paperFieldGroup: {
    gap: 4,
  },
  paperLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
    color: primitives.colors.mutedStone,
    textTransform: 'uppercase',
  },
  paperInputWrap: {
    minHeight: hitTargets.primaryButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
    backgroundColor: primitives.colors.pureWhite,
    borderColor: primitives.colors.galvanizedSteel,
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
  },
  paperInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 16,
    lineHeight: 22,
    color: primitives.colors.castIronInk,
    paddingVertical: 0,
  },
  notesInput: {
    minHeight: 84,
    backgroundColor: primitives.colors.pureWhite,
    borderColor: primitives.colors.galvanizedSteel,
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.sm + 2,
    fontSize: 15,
    lineHeight: 20,
    color: primitives.colors.castIronInk,
    textAlignVertical: 'top',
  },
  editItemsSection: {
    gap: primitives.space.sm,
  },
  editFooterBtns: {
    flexDirection: 'row',
    gap: primitives.space.sm,
    marginTop: primitives.space.xs,
  },
  editBtnHalf: {
    flex: 1,
  },
  totalsCard: {
    borderTopWidth: primitives.borderWidth.heavy,
    borderTopColor: primitives.colors.castIronInk,
    paddingTop: primitives.space.md,
    gap: primitives.space.xs + 2,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 15,
    lineHeight: 20,
    color: primitives.colors.slateStone,
  },
  totalValue: {
    fontSize: 15,
    lineHeight: 20,
    color: primitives.colors.castIronInk,
    fontVariant: ['tabular-nums'],
  },
  grandTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: primitives.space.xs,
    paddingTop: primitives.space.sm,
    paddingBottom: primitives.space.sm,
    borderTopWidth: primitives.borderWidth.structural,
    borderTopColor: primitives.colors.galvanizedSteel,
    borderBottomWidth: 3,
    borderBottomColor: primitives.colors.castIronInk,
  },
  grandTotalLabel: {
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: primitives.colors.castIronInk,
  },
  grandTotalValue: {
    fontSize: 28,
    lineHeight: 34,
    color: primitives.colors.castIronInk,
    fontVariant: ['tabular-nums'],
  },
  bottomDock: {
    borderTopWidth: primitives.borderWidth.structural,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.md,
    alignItems: 'center',
  },
  dockInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    gap: primitives.space.sm,
  },
  dockRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  dockBtnPrimary: {
    flex: 1.35,
  },
  dockBtn: {
    flex: 1,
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

