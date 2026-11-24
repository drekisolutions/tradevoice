import React, { useMemo, useState } from 'react';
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
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Archive,
  Calendar,
  Camera,
  Check,
  Clock,
  ClipboardPaste,
  Lock,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react-native';

import {
  EmptyWorkshopState,
  IndustrialButton,
  QuotaFuelGauge,
  ScreenHeader,
  triggerHaptic,
  useTradeTheme,
} from '../../components';
import {
  hitTargets,
  iconSizes,
  layout,
  primitives,
  shadows,
} from '../../constants/theme';
import { confirmAction, showAlert } from '../../lib/confirm';
import { renderLeadTemplate } from '../../lib/invoiceMath';
import { sendMissedCallReply } from '../../lib/pdfShare';
import type {
  LeadLogStatus,
  LeadTemplate,
  RecoveryChannel,
} from '../../lib/types';
import { useTradeVoiceStore } from '../../store/useTradeVoiceStore';

const ETA_OPTIONS = ['15 min', '30 min', 'Today', 'Tomorrow'] as const;
const VARIABLE_TOKENS = [
  '{owner_name}',
  '{trade_name}',
  '{eta}',
  '{payment_link}',
] as const;

function extractPhoneCandidate(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const match = cleaned.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  return match ? match[0].trim() : cleaned.slice(0, 24);
}

function formatLogTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getTemplateIcon(index: number, title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('photo') || lower.includes('quote')) return Camera;
  if (lower.includes('tomorrow') || lower.includes('slot') || lower.includes('after')) {
    return Calendar;
  }
  if (index === 0 || lower.includes('job') || lower.includes('sink')) return Wrench;
  return MessageSquare;
}

export default function LeadsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme();

  const plan = useTradeVoiceStore((s) => s.plan);
  const invoicesCreatedCount = useTradeVoiceStore((s) => s.invoicesCreatedCount);
  const businessProfile = useTradeVoiceStore((s) => s.businessProfile);
  const leadTemplates = useTradeVoiceStore((s) => s.leadTemplates);
  const leadRecoveryLogs = useTradeVoiceStore((s) => s.leadRecoveryLogs);
  const saveLeadTemplate = useTradeVoiceStore((s) => s.saveLeadTemplate);
  const deleteLeadTemplate = useTradeVoiceStore((s) => s.deleteLeadTemplate);
  const logLeadRecovery = useTradeVoiceStore((s) => s.logLeadRecovery);
  const updateLeadLogStatus = useTradeVoiceStore((s) => s.updateLeadLogStatus);

  const isPremium = plan === 'premium';

  const [prospectName, setProspectName] = useState('');
  const [prospectPhone, setProspectPhone] = useState('');
  const [selectedEta, setSelectedEta] = useState<string>('15 min');
  const [sendingKey, setSendingKey] = useState<string | null>(null);

  // Custom template modal state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftChannel, setDraftChannel] = useState<RecoveryChannel>('sms');

  const sortedTemplates = useMemo(
    () => [...leadTemplates].sort((a, b) => a.sort_order - b.sort_order),
    [leadTemplates]
  );

  const handlePastePhone = async () => {
    triggerHaptic('light');
    try {
      const text = await Clipboard.getStringAsync();
      const candidate = extractPhoneCandidate(text);
      if (!candidate) {
        showAlert('Clipboard Empty', 'Copy a missed caller number first, then tap Paste #.');
        return;
      }
      setProspectPhone(candidate);
    } catch {
      showAlert('Clipboard Unavailable', 'Enter the caller phone number directly below.');
    }
  };

  const handleSendReply = async (template: LeadTemplate, channel: RecoveryChannel) => {
    const key = `${template.id}:${channel}`;
    setSendingKey(key);
    triggerHaptic('medium');

    try {
      const result = await sendMissedCallReply(
        template,
        businessProfile,
        channel,
        prospectPhone.trim(),
        selectedEta
      );

      logLeadRecovery({
        template_id: template.id,
        template_title: template.title,
        prospect_name: prospectName.trim() || 'Missed Caller',
        prospect_phone: prospectPhone.trim(),
        channel,
        message_sent: result.message,
        status: 'sent',
      });
    } finally {
      setSendingKey(null);
    }
  };

  const openNewTemplateBuilder = () => {
    triggerHaptic('light');
    if (!isPremium) {
      router.push('/upgrade');
      return;
    }
    setEditingTemplateId(null);
    setDraftTitle('');
    setDraftBody(
      'Hey! {owner_name} at {trade_name} here. Sorry I missed your call — I can be free in {eta}. Reply with your address and what happened!'
    );
    setDraftChannel('sms');
    setBuilderOpen(true);
  };

  const openEditTemplateBuilder = (tpl: LeadTemplate) => {
    triggerHaptic('light');
    if (!isPremium) {
      router.push('/upgrade');
      return;
    }
    setEditingTemplateId(tpl.id);
    setDraftTitle(tpl.title);
    setDraftBody(tpl.body_template);
    setDraftChannel(tpl.channel_preference);
    setBuilderOpen(true);
  };

  const handleDeleteTemplate = async (tpl: LeadTemplate) => {
    const confirmed = await confirmAction(
      'Delete Template',
      `Remove "${tpl.title}" from your quick-reply deck?`,
      'Delete',
      true
    );
    if (!confirmed) return;
    triggerHaptic('medium');
    deleteLeadTemplate(tpl.id);
  };

  const handleSaveTemplate = () => {
    if (!draftTitle.trim() || !draftBody.trim()) {
      triggerHaptic('error');
      showAlert('Missing Fields', 'Enter both a template title and message text.');
      return;
    }
    saveLeadTemplate({
      id: editingTemplateId ?? undefined,
      title: draftTitle.trim(),
      body_template: draftBody.trim(),
      channel_preference: draftChannel,
      is_default: false,
    });
    triggerHaptic('success');
    setBuilderOpen(false);
  };

  const appendVariableToken = (token: string) => {
    triggerHaptic('light');
    setDraftBody((prev) => {
      const needsSpace = prev.length > 0 && !/\s$/.test(prev);
      return `${prev}${needsSpace ? ' ' : ''}${token}`;
    });
  };

  const handleCycleLogStatus = (logId: string, status: LeadLogStatus) => {
    triggerHaptic('light');
    updateLeadLogStatus(logId, status);
  };

  const liveBuilderPreview = useMemo(
    () => renderLeadTemplate(draftBody, businessProfile, selectedEta),
    [draftBody, businessProfile, selectedEta]
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.bgCanvas }]}>
      <ScreenHeader
        title="MISSED-CALL DECK"
        subtitle="Text back before they call the next truck"
        safeTop
        rightAction={
          <QuotaFuelGauge
            plan={plan}
            invoicesCreatedCount={invoicesCreatedCount}
            compact
            onPress={() => router.push('/upgrade')}
          />
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.innerContainer}>
            {/* QUICK PROSPECT INPUT BAR */}
            <View
              style={[
                styles.card,
                shadows.card,
                {
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderDefault,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderLeft}>
                  <Phone
                    size={iconSizes.sm}
                    color={theme.colors.accentPrimary}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                  <Text
                    style={[
                      theme.typography.sectionTitle,
                      { color: theme.colors.textPrimary },
                    ]}
                  >
                    CALLER DETAILS
                  </Text>
                </View>

                <View style={styles.headerActionsRow}>
                  <Pressable
                    onPress={handlePastePhone}
                    hitSlop={hitTargets.defaultHitSlop}
                    android_ripple={{ color: theme.colors.ripple, borderless: false }}
                    accessibilityRole="button"
                    accessibilityLabel="Paste caller phone number from clipboard"
                    style={({ pressed }) => [
                      styles.compactPillBtn,
                      {
                        backgroundColor: pressed
                          ? theme.colors.bgSurfaceElevated
                          : theme.colors.bgCanvas,
                        borderColor: theme.colors.borderStrong,
                      },
                    ]}
                  >
                    <ClipboardPaste
                      size={iconSizes.xs}
                      color={theme.colors.textPrimary}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.compactPillText,
                        { color: theme.colors.textPrimary, fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      Paste #
                    </Text>
                  </Pressable>

                  {(prospectName.length > 0 || prospectPhone.length > 0) && (
                    <Pressable
                      onPress={() => {
                        triggerHaptic('light');
                        setProspectName('');
                        setProspectPhone('');
                      }}
                      hitSlop={hitTargets.defaultHitSlop}
                      android_ripple={{ color: theme.colors.ripple, borderless: false }}
                      accessibilityRole="button"
                      accessibilityLabel="Clear caller details"
                      style={({ pressed }) => [
                        styles.compactPillBtn,
                        {
                          backgroundColor: pressed
                            ? theme.colors.bgSurfaceElevated
                            : theme.colors.bgCanvas,
                          borderColor: theme.colors.borderDefault,
                        },
                      ]}
                    >
                      <X
                        size={iconSizes.xs}
                        color={theme.colors.textMuted}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                    </Pressable>
                  )}
                </View>
              </View>

              <View style={styles.inputGrid}>
                <View style={styles.inputFieldWrap}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted, marginBottom: 6 },
                    ]}
                  >
                    Caller Name (Optional)
                  </Text>
                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: theme.components.input.bg,
                        borderColor: theme.components.input.border,
                      },
                    ]}
                  >
                    <User
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={prospectName}
                      onChangeText={setProspectName}
                      placeholder="e.g. Sarah Jenkins"
                      placeholderTextColor={theme.components.input.placeholder}
                      returnKeyType="next"
                      accessibilityLabel="Caller name"
                      style={[
                        styles.textInput,
                        {
                          color: theme.components.input.text,
                          fontFamily: theme.fonts.sansMedium,
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.inputFieldWrap}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted, marginBottom: 6 },
                    ]}
                  >
                    Phone Number
                  </Text>
                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: theme.components.input.bg,
                        borderColor: theme.components.input.border,
                      },
                    ]}
                  >
                    <Phone
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={prospectPhone}
                      onChangeText={setProspectPhone}
                      placeholder="(555) 234-5678"
                      placeholderTextColor={theme.components.input.placeholder}
                      keyboardType="phone-pad"
                      returnKeyType="done"
                      accessibilityLabel="Caller phone number"
                      style={[
                        styles.textInput,
                        {
                          color: theme.components.input.text,
                          fontFamily: theme.fonts.monoMedium,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>

              {/* ETA QUICK CHIPS */}
              <View style={styles.etaSection}>
                <View style={styles.etaLabelRow}>
                  <Clock
                    size={iconSizes.xs}
                    color={theme.colors.textMuted}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    CALLBACK ETA ({'{eta}'})
                  </Text>
                </View>
                <View style={styles.chipRow}>
                  {ETA_OPTIONS.map((eta) => {
                    const active = selectedEta === eta;
                    return (
                      <Pressable
                        key={eta}
                        onPress={() => {
                          triggerHaptic('light');
                          setSelectedEta(eta);
                        }}
                        android_ripple={{ color: theme.colors.ripple, borderless: false }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Set callback ETA to ${eta}`}
                        style={[
                          styles.etaChip,
                          {
                            backgroundColor: active
                              ? theme.mode === 'dark'
                                ? primitives.colors.highVisOrange
                                : primitives.colors.castIronInk
                              : theme.colors.bgCanvas,
                            borderColor: active
                              ? theme.mode === 'dark'
                                ? primitives.colors.highVisOrange
                                : primitives.colors.castIronInk
                              : theme.colors.borderStrong,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.etaChipText,
                            {
                              color: active
                                ? theme.mode === 'dark'
                                  ? primitives.colors.castIronInk
                                  : primitives.colors.pureWhite
                                : theme.colors.textPrimary,
                              fontFamily: theme.fonts.monoBold,
                            },
                          ]}
                        >
                          {eta}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* 1-TAP TEMPLATE DECK */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Text
                  style={[
                    theme.typography.sectionTitle,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  QUICK-REPLY DECK
                </Text>
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor: theme.colors.bgSurface,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.monoBadge,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {sortedTemplates.length}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={openNewTemplateBuilder}
                android_ripple={{ color: theme.colors.ripple, borderless: false }}
                accessibilityRole="button"
                accessibilityLabel={
                  isPremium ? 'Create new custom template' : 'Unlock custom templates in Pro'
                }
                style={({ pressed }) => [
                  styles.newTemplateBtn,
                  {
                    backgroundColor: pressed
                      ? theme.colors.accentPressed
                      : isPremium
                        ? theme.colors.accentPrimary
                        : primitives.colors.cabCharcoal,
                    borderColor: isPremium
                      ? theme.colors.accentPressed
                      : primitives.colors.slateStone,
                  },
                ]}
              >
                {isPremium ? (
                  <Plus
                    size={iconSizes.xs}
                    color={theme.colors.textOnAccent}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                ) : (
                  <Lock
                    size={iconSizes.xs}
                    color={primitives.colors.highVisOrange}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                )}
                <Text
                  style={[
                    styles.newTemplateText,
                    {
                      color: isPremium
                        ? theme.colors.textOnAccent
                        : primitives.colors.chalkWhite,
                      fontFamily: theme.fonts.sansBold,
                    },
                  ]}
                >
                  + New Template
                </Text>
                {!isPremium && (
                  <View style={styles.proMiniTag}>
                    <Text
                      style={[
                        styles.proMiniTagText,
                        { fontFamily: theme.fonts.monoBold },
                      ]}
                    >
                      PRO
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>

            <View style={styles.deckList}>
              {sortedTemplates.map((tpl, index) => {
                const IconComp = getTemplateIcon(index, tpl.title);
                const renderedMessage = renderLeadTemplate(
                  tpl.body_template,
                  businessProfile,
                  selectedEta
                );
                const isCustom = !tpl.is_default;

                return (
                  <View
                    key={tpl.id}
                    style={[
                      styles.card,
                      shadows.card,
                      {
                        backgroundColor: theme.colors.bgSurface,
                        borderColor: theme.colors.borderDefault,
                      },
                    ]}
                  >
                    <View style={styles.templateHeader}>
                      <View style={styles.templateTitleGroup}>
                        <View
                          style={[
                            styles.templateIconBox,
                            {
                              backgroundColor: theme.colors.bgAccentWash,
                              borderColor: theme.colors.accentBorder,
                            },
                          ]}
                        >
                          <IconComp
                            size={iconSizes.sm}
                            color={theme.colors.textAccentLink}
                            strokeWidth={iconSizes.strokeWidth}
                          />
                        </View>
                        <View style={styles.templateTitleTextWrap}>
                          <Text
                            style={[
                              theme.typography.cardTitle,
                              { color: theme.colors.textPrimary },
                            ]}
                          >
                            {tpl.title}
                          </Text>
                          <Text
                            style={[
                              theme.typography.monoBadge,
                              { color: theme.colors.textMuted },
                            ]}
                          >
                            {isCustom ? 'CUSTOM TEMPLATE' : 'FIELD DEFAULT'}
                          </Text>
                        </View>
                      </View>

                      {isCustom && (
                        <View style={styles.templateActionIcons}>
                          <Pressable
                            onPress={() => openEditTemplateBuilder(tpl)}
                            hitSlop={hitTargets.defaultHitSlop}
                            android_ripple={{ color: theme.colors.ripple, borderless: true }}
                            accessibilityRole="button"
                            accessibilityLabel={`Edit template ${tpl.title}`}
                            style={styles.iconActionBtn}
                          >
                            <Pencil
                              size={iconSizes.sm}
                              color={theme.colors.textSecondary}
                              strokeWidth={iconSizes.strokeWidth}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeleteTemplate(tpl)}
                            hitSlop={hitTargets.defaultHitSlop}
                            android_ripple={{ color: theme.colors.ripple, borderless: true }}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete template ${tpl.title}`}
                            style={styles.iconActionBtn}
                          >
                            <Trash2
                              size={iconSizes.sm}
                              color={theme.colors.destructive}
                              strokeWidth={iconSizes.strokeWidth}
                            />
                          </Pressable>
                        </View>
                      )}
                    </View>

                    {/* Live Interpolated Preview Box */}
                    <View
                      style={[
                        styles.previewBox,
                        {
                          backgroundColor:
                            theme.mode === 'dark'
                              ? primitives.colors.cabCharcoal
                              : primitives.colors.workOrderCream,
                          borderColor: theme.colors.borderSubtle,
                          borderLeftColor: primitives.colors.safetySignalOrange,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.previewText,
                          {
                            color: theme.colors.textPrimary,
                            fontFamily: theme.fonts.sansMedium,
                          },
                        ]}
                      >
                        {renderedMessage}
                      </Text>
                    </View>

                    {/* Side-by-side 56dp SMS & WhatsApp Launchers */}
                    <View style={styles.channelRow}>
                      <View style={styles.channelBtnWrap}>
                        <IndustrialButton
                          label="Text SMS"
                          variant="sms"
                          icon={MessageSquare}
                          uppercase={false}
                          loading={sendingKey === `${tpl.id}:sms`}
                          onPress={() => handleSendReply(tpl, 'sms')}
                          accessibilityLabel={`Send ${tpl.title} via Text SMS`}
                        />
                      </View>
                      <View style={styles.channelBtnWrap}>
                        <IndustrialButton
                          label="WhatsApp"
                          variant="whatsapp"
                          icon={Send}
                          uppercase={false}
                          loading={sendingKey === `${tpl.id}:whatsapp`}
                          onPress={() => handleSendReply(tpl, 'whatsapp')}
                          accessibilityLabel={`Send ${tpl.title} via WhatsApp`}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* LEAD-SAVE HISTORY SECTION */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Text
                  style={[
                    theme.typography.sectionTitle,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  LEAD-SAVE HISTORY
                </Text>
                {!isPremium && (
                  <View
                    style={[
                      styles.proPill,
                      {
                        backgroundColor: primitives.colors.cabCharcoal,
                        borderColor: primitives.colors.safetySignalOrange,
                      },
                    ]}
                  >
                    <Lock
                      size={11}
                      color={primitives.colors.highVisOrange}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.proPillText,
                        { fontFamily: theme.fonts.monoBold },
                      ]}
                    >
                      PRO
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {!isPremium ? (
              <View
                style={[
                  styles.proGateCard,
                  shadows.card,
                  {
                    backgroundColor: primitives.colors.cabCharcoal,
                    borderColor: primitives.colors.brushedSteel,
                  },
                ]}
              >
                <View style={styles.proGateHeader}>
                  <ShieldCheck
                    size={iconSizes.md}
                    color={primitives.colors.highVisOrange}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                  <Text
                    style={[
                      styles.proGateTitle,
                      { fontFamily: theme.fonts.displayBold },
                    ]}
                  >
                    TRACK SAVED LEADS FROM SENT TO BOOKED
                  </Text>
                </View>
                <Text
                  style={[
                    styles.proGateCopy,
                    { fontFamily: theme.fonts.sansRegular },
                  ]}
                >
                  Upgrade to TradeVoice Pro to unlock custom missed-call templates and your persistent Lead-Save History log (`Sent` → `Booked` → `Archived`).
                  {leadRecoveryLogs.length > 0
                    ? ` (${leadRecoveryLogs.length} local ${leadRecoveryLogs.length === 1 ? 'reply' : 'replies'} recorded)`
                    : ''}
                </Text>
                <IndustrialButton
                  label="Unlock Pro Lead Tools"
                  variant="primary"
                  icon={Lock}
                  fullWidth
                  onPress={() => router.push('/upgrade')}
                />
              </View>
            ) : leadRecoveryLogs.length === 0 ? (
              <EmptyWorkshopState
                variant="leads"
                title="No Saved Leads Yet"
                description="Tap Text SMS or WhatsApp on any template above to reply to a missed call and log it here."
              />
            ) : (
              <View style={styles.logsList}>
                {leadRecoveryLogs.map((log) => {
                  const statuses: LeadLogStatus[] = ['sent', 'booked', 'archived'];
                  return (
                    <View
                      key={log.id}
                      style={[
                        styles.card,
                        shadows.card,
                        {
                          backgroundColor: theme.colors.bgSurface,
                          borderColor: theme.colors.borderDefault,
                        },
                      ]}
                    >
                      <View style={styles.logTopRow}>
                        <View style={styles.logIdentity}>
                          <Text
                            style={[
                              theme.typography.cardTitle,
                              { color: theme.colors.textPrimary },
                            ]}
                          >
                            {log.prospect_name || 'Missed Caller'}
                          </Text>
                          <Text
                            style={[
                              theme.typography.monoBadge,
                              { color: theme.colors.textMuted },
                            ]}
                          >
                            {[
                              log.prospect_phone || 'No phone entered',
                              log.channel.toUpperCase(),
                              formatLogTimestamp(log.created_at),
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </Text>
                        </View>
                      </View>

                      <Text
                        numberOfLines={2}
                        style={[
                          theme.typography.body,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {log.message_sent}
                      </Text>

                      <View style={styles.logStatusRow}>
                        {statuses.map((st) => {
                          const active = log.status === st;
                          const activeBg =
                            st === 'booked'
                              ? primitives.colors.paidGreen
                              : st === 'archived'
                                ? primitives.colors.slateStone
                                : primitives.colors.safetySignalOrange;
                          return (
                            <Pressable
                              key={st}
                              onPress={() => handleCycleLogStatus(log.id, st)}
                              android_ripple={{ color: theme.colors.ripple, borderless: false }}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              accessibilityLabel={`Mark lead as ${st}`}
                              style={[
                                styles.logStatusChip,
                                {
                                  backgroundColor: active
                                    ? activeBg
                                    : theme.colors.bgCanvas,
                                  borderColor: active
                                    ? activeBg
                                    : theme.colors.borderStrong,
                                },
                              ]}
                            >
                              {st === 'booked' && active ? (
                                <Check
                                  size={13}
                                  color={primitives.colors.pureWhite}
                                  strokeWidth={2.5}
                                />
                              ) : st === 'archived' && active ? (
                                <Archive
                                  size={13}
                                  color={primitives.colors.pureWhite}
                                  strokeWidth={2.5}
                                />
                              ) : null}
                              <Text
                                style={[
                                  styles.logStatusText,
                                  {
                                    color: active
                                      ? primitives.colors.pureWhite
                                      : theme.colors.textPrimary,
                                    fontFamily: theme.fonts.monoBold,
                                  },
                                ]}
                              >
                                {st.toUpperCase()}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* CUSTOM TEMPLATE BUILDER MODAL */}
      <Modal
        visible={builderOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBuilderOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalBackdrop, { backgroundColor: theme.colors.scrimModal }]}
        >
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: theme.colors.bgSurface,
                borderColor: theme.colors.borderStrong,
                paddingBottom: Math.max(insets.bottom, 16) + 16,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text
                style={[
                  theme.typography.screenTitle,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {editingTemplateId ? 'EDIT TEMPLATE' : 'NEW CUSTOM TEMPLATE'}
              </Text>
              <Pressable
                onPress={() => setBuilderOpen(false)}
                hitSlop={hitTargets.defaultHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Close template builder"
                style={styles.modalCloseBtn}
              >
                <X
                  size={iconSizes.md}
                  color={theme.colors.textPrimary}
                  strokeWidth={iconSizes.strokeWidth}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.textMuted, marginBottom: 6 },
                ]}
              >
                Template Title
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: theme.components.input.bg,
                    borderColor: theme.components.input.border,
                    marginBottom: 14,
                  },
                ]}
              >
                <TextInput
                  value={draftTitle}
                  onChangeText={setDraftTitle}
                  placeholder="e.g. Emergency After-Hours Callback"
                  placeholderTextColor={theme.components.input.placeholder}
                  style={[
                    styles.textInput,
                    {
                      color: theme.components.input.text,
                      fontFamily: theme.fonts.sansMedium,
                    },
                  ]}
                />
              </View>

              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.textMuted, marginBottom: 6 },
                ]}
              >
                Default Launch Channel
              </Text>
              <View style={[styles.chipRow, { marginBottom: 14 }]}>
                {(['sms', 'whatsapp'] as RecoveryChannel[]).map((ch) => {
                  const active = draftChannel === ch;
                  return (
                    <Pressable
                      key={ch}
                      onPress={() => {
                        triggerHaptic('light');
                        setDraftChannel(ch);
                      }}
                      style={[
                        styles.etaChip,
                        {
                          backgroundColor: active
                            ? primitives.colors.safetySignalOrange
                            : theme.colors.bgCanvas,
                          borderColor: active
                            ? primitives.colors.safetyOrangeDeep
                            : theme.colors.borderStrong,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.etaChipText,
                          {
                            color: active
                              ? primitives.colors.pureWhite
                              : theme.colors.textPrimary,
                            fontFamily: theme.fonts.monoBold,
                          },
                        ]}
                      >
                        {ch === 'sms' ? 'TEXT SMS' : 'WHATSAPP'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.textMuted, marginBottom: 6 },
                ]}
              >
                Tap Variable To Insert
              </Text>
              <View style={[styles.chipRow, { marginBottom: 12 }]}>
                {VARIABLE_TOKENS.map((tok) => (
                  <Pressable
                    key={tok}
                    onPress={() => appendVariableToken(tok)}
                    style={[
                      styles.tokenChip,
                      {
                        backgroundColor: theme.colors.bgAccentWash,
                        borderColor: theme.colors.accentBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.monoBadge,
                        { color: theme.colors.textAccentLink },
                      ]}
                    >
                      + {tok}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.textMuted, marginBottom: 6 },
                ]}
              >
                Message Body
              </Text>
              <TextInput
                value={draftBody}
                onChangeText={setDraftBody}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Write your reply message..."
                placeholderTextColor={theme.components.input.placeholder}
                style={[
                  styles.multilineInput,
                  {
                    backgroundColor: theme.components.input.bg,
                    borderColor: theme.components.input.border,
                    color: theme.components.input.text,
                    fontFamily: theme.fonts.sansRegular,
                  },
                ]}
              />

              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.textMuted, marginTop: 14, marginBottom: 6 },
                ]}
              >
                Live Preview
              </Text>
              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor:
                      theme.mode === 'dark'
                        ? primitives.colors.cabCharcoal
                        : primitives.colors.workOrderCream,
                    borderColor: theme.colors.borderSubtle,
                    borderLeftColor: primitives.colors.safetySignalOrange,
                    marginBottom: 16,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.previewText,
                    {
                      color: theme.colors.textPrimary,
                      fontFamily: theme.fonts.sansMedium,
                    },
                  ]}
                >
                  {liveBuilderPreview || 'Preview updates as you type...'}
                </Text>
              </View>

              <View style={styles.modalBtnRow}>
                <View style={styles.channelBtnWrap}>
                  <IndustrialButton
                    label="Cancel"
                    variant="secondary"
                    uppercase={false}
                    onPress={() => setBuilderOpen(false)}
                  />
                </View>
                <View style={styles.channelBtnWrap}>
                  <IndustrialButton
                    label="Save Template"
                    variant="primary"
                    uppercase={false}
                    onPress={handleSaveTemplate}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.lg,
  },
  innerContainer: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: primitives.space.lg,
  },
  card: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  compactPillBtn: {
    minHeight: 40,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactPillText: {
    fontSize: 13,
  },
  inputGrid: {
    gap: primitives.space.md,
  },
  inputFieldWrap: {
    width: '100%',
  },
  inputBox: {
    minHeight: hitTargets.primaryButton,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    paddingHorizontal: primitives.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: primitives.space.sm,
  },
  etaSection: {
    gap: primitives.space.sm,
    paddingTop: primitives.space.xs,
  },
  etaLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.space.sm,
  },
  etaChip: {
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaChipText: {
    fontSize: 13,
    letterSpacing: 0.4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
    marginTop: primitives.space.xs,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  countBadge: {
    paddingHorizontal: primitives.space.sm,
    paddingVertical: 2,
    borderRadius: primitives.radii.xs,
    borderWidth: primitives.borderWidth.structural,
  },
  newTemplateBtn: {
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  newTemplateText: {
    fontSize: 13,
  },
  proMiniTag: {
    backgroundColor: primitives.colors.safetySignalOrange,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  proMiniTagText: {
    color: primitives.colors.pureWhite,
    fontSize: 10,
  },
  deckList: {
    gap: primitives.space.md,
  },
  templateHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  templateTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
  },
  templateIconBox: {
    width: 40,
    height: 40,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateTitleTextWrap: {
    flex: 1,
    gap: 2,
  },
  templateActionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs,
  },
  iconActionBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    borderLeftWidth: 4,
    padding: primitives.space.md,
  },
  previewText: {
    fontSize: 15,
    lineHeight: 22,
  },
  channelRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  channelBtnWrap: {
    flex: 1,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: primitives.radii.xs,
    borderWidth: 1,
  },
  proPillText: {
    color: primitives.colors.highVisOrange,
    fontSize: 11,
  },
  proGateCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.md,
  },
  proGateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  proGateTitle: {
    flex: 1,
    color: primitives.colors.chalkWhite,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 0.4,
  },
  proGateCopy: {
    color: primitives.colors.brushedZinc,
    fontSize: 15,
    lineHeight: 22,
  },
  logsList: {
    gap: primitives.space.md,
  },
  logTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  logIdentity: {
    flex: 1,
    gap: 2,
  },
  logStatusRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  logStatusChip: {
    flex: 1,
    minHeight: hitTargets.minCompact,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  logStatusText: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: primitives.radii.lg,
    borderTopRightRadius: primitives.radii.lg,
    borderTopWidth: primitives.borderWidth.heavy,
    paddingHorizontal: primitives.space.lg,
    paddingTop: primitives.space.lg,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: primitives.space.md,
  },
  modalCloseBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScrollContent: {
    paddingBottom: primitives.space.md,
  },
  tokenChip: {
    minHeight: 40,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multilineInput: {
    minHeight: 112,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.md,
    fontSize: 16,
    lineHeight: 22,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
});
