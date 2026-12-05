import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  Calendar,
  CircleCheck,
  Cpu,
  FilePlus,
  FileText,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Sparkles,
  User,
  Wrench,
  X,
} from 'lucide-react-native';

import { WorkVoiceLandingPage } from '../../components/landing/WorkVoiceLandingPage';
import { useWebCabStore } from '../../components/landing/webCabStore';
import { drekiColors, drekiFonts } from '../../constants/drekiBrand';

import {
  IndustrialButton,
  LineItemRow,
  PerforatedTicketCard,
  QuotaFuelGauge,
  ScreenHeader,
  StatusStamp,
  VoiceMicBeacon,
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
import { showAlert } from '../../lib/confirm';
import { confirmSentAfterCompose } from '../../lib/sendStatus';
import {
  calculateInvoiceTotals,
  formatCents,
  formatInvoiceNumber,
} from '../../lib/invoiceMath';
import {
  exportAndShareInvoicePdf,
  sendInvoiceViaSms,
  sendInvoiceViaWhatsApp,
} from '../../lib/pdfShare';
import {
  abortListening,
  startListening,
  stopListening,
} from '../../lib/speech';
import type {
  Invoice,
  LineItem,
  ParseSource,
  SampleTradeNote,
} from '../../lib/types';
import { SAMPLE_TRADE_NOTES } from '../../lib/voiceParser';
import { useTradeVoiceStore } from '../../store/useTradeVoiceStore';

const DUE_DAY_OPTIONS = [
  { label: 'Receipt', days: 0 },
  { label: 'Net 7', days: 7 },
  { label: 'Net 15', days: 15 },
  { label: 'Net 30', days: 30 },
] as const;

const SAMPLE_PILL_SHORT_LABELS: Record<string, string> = {
  plumber: 'Plumber',
  electrician: 'Electrician',
  hvac: 'HVAC',
};

function addDaysIso(days: number): string {
  const now = new Date();
  const utc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + days
  );
  return new Date(utc).toISOString().slice(0, 10);
}

function makeBlankLineItem(index = 0): LineItem {
  return {
    id: `draft-item-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    description: '',
    category: index === 0 ? 'labor' : 'parts',
    quantity: 1,
    unit_price_cents: 0,
  };
}

function formatParseBadge(source: ParseSource): string {
  switch (source) {
    case 'ai_edge':
      return 'AI PARSED';
    case 'sample':
      return 'SAMPLE NOTE';
    case 'manual':
      return 'MANUAL TICKET';
    default:
      return 'OFFLINE PARSER';
  }
}

export default function VoiceCabScreen() {
  const isStandaloneApp = useWebCabStore((state) => state.isStandaloneApp);
  const isWebCabOpen = useWebCabStore((state) => state.isWebCabOpen);
  const initFromUrl = useWebCabStore((state) => state.initFromUrl);
  const openWebCab = useWebCabStore((state) => state.openWebCab);
  const closeWebCab = useWebCabStore((state) => state.closeWebCab);

  useEffect(() => {
    if (Platform.OS === 'web') {
      initFromUrl();
    }
  }, [initFromUrl]);

  if (Platform.OS === 'web' && !isWebCabOpen && !isStandaloneApp) {
    return <WorkVoiceLandingPage onOpenWebCab={openWebCab} />;
  }

  const showWebCabBanner =
    Platform.OS === 'web' && isWebCabOpen && !isStandaloneApp;

  return (
    <View style={styles.webCabWrapper}>
      {showWebCabBanner ? (
        <View style={styles.webCabTopStrip}>
          <View style={styles.webCabBrandRow}>
            <Image
              source={require('../../assets/dreki-mark.png')}
              style={styles.webCabMark}
              accessibilityLabel="Dreki Solutions Dragon Mark"
            />
            <Text style={styles.webCabTitle}>WORKVOICE WEB CAB</Text>
          </View>
          <Pressable
            onPress={closeWebCab}
            accessibilityRole="button"
            accessibilityLabel="Back to the WorkVoice site"
            style={styles.webCabBackBtn}
          >
            <ArrowLeft
              size={14}
              color={drekiColors.dragonGoldLight}
              strokeWidth={2}
            />
            <Text style={styles.webCabBackText}>
              Back to the WorkVoice site
            </Text>
          </Pressable>
        </View>
      ) : null}
      <VoiceCabContent />
    </View>
  );
}

function VoiceCabContent() {
  const theme = useTradeTheme();
  const router = useRouter();
  const isFocused = useIsFocused();

  const plan = useTradeVoiceStore((state) => state.plan);
  const userId = useTradeVoiceStore((state) => state.userId);
  const invoicesCreatedCount = useTradeVoiceStore(
    (state) => state.invoicesCreatedCount
  );
  const businessProfile = useTradeVoiceStore((state) => state.businessProfile);
  const invoices = useTradeVoiceStore((state) => state.invoices);
  const parseVoiceTranscript = useTradeVoiceStore(
    (state) => state.parseVoiceTranscript
  );
  const createInvoice = useTradeVoiceStore((state) => state.createInvoice);
  const updateInvoice = useTradeVoiceStore((state) => state.updateInvoice);
  const setInvoiceStatus = useTradeVoiceStore((state) => state.setInvoiceStatus);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [noteText, setNoteText] = useState('');
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  // Draft ticket state
  const [showDraft, setShowDraft] = useState(false);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dueDays, setDueDays] = useState<number>(7);
  const [dueDate, setDueDate] = useState<string>(() => addDaysIso(7));
  const [jobSummary, setJobSummary] = useState('');
  const [draftItems, setDraftItems] = useState<LineItem[]>([]);
  const [parseSource, setParseSource] = useState<ParseSource>('offline_regex');
  const [dispatchBusy, setDispatchBusy] = useState<'pdf' | 'sms' | 'whatsapp' | null>(
    null
  );

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const savedInvoice = useMemo<Invoice | undefined>(() => {
    if (!savedInvoiceId) return undefined;
    return invoices.find((inv) => inv.id === savedInvoiceId);
  }, [invoices, savedInvoiceId]);

  const cleanPrefix =
    businessProfile.invoice_prefix.replace(/-+$/, '') || '2026';
  const previewInvoiceNumber =
    savedInvoice?.invoice_number ??
    formatInvoiceNumber(cleanPrefix, businessProfile.next_invoice_number || 1);

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(draftItems, businessProfile.tax_rate_percent || 0),
    [businessProfile.tax_rate_percent, draftItems]
  );

  useEffect(() => {
    if (isRecording) {
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRecording]);

  useEffect(() => {
    return () => {
      abortListening();
    };
  }, []);

  const populateDraftFromParsed = useCallback(
    (
      parsed: {
        clientName: string;
        clientPhone: string;
        lineItems: LineItem[];
        dueDays: number;
        dueDate: string;
        notes: string;
        rawTranscript: string;
        parseSource: ParseSource;
      },
      explicitSource?: ParseSource
    ) => {
      setSavedInvoiceId(null);
      setClientName(parsed.clientName);
      setClientPhone(parsed.clientPhone);
      setDueDays(parsed.dueDays);
      setDueDate(parsed.dueDate || addDaysIso(parsed.dueDays));
      setJobSummary(parsed.notes || parsed.rawTranscript);
      setDraftItems(
        parsed.lineItems.length > 0
          ? parsed.lineItems.map((item, idx) => ({
              ...item,
              id: item.id || `parsed-${Date.now()}-${idx}`,
            }))
          : [makeBlankLineItem(0)]
      );
      setParseSource(explicitSource ?? parsed.parseSource);
      setShowDraft(true);
      triggerHaptic('success');
    },
    []
  );

  const handleParseNote = useCallback(
    async (rawInput?: string, explicitSource?: ParseSource) => {
      const sourceText = (rawInput ?? noteText).trim();
      if (!sourceText) {
        triggerHaptic('error');
        setVoiceBanner(
          'Speak a job note, tap a sample note, or open a Blank Invoice.'
        );
        return;
      }

      setVoiceBanner(null);
      setIsParsing(true);
      try {
        const parsed = await parseVoiceTranscript(sourceText);
        populateDraftFromParsed(parsed, explicitSource);
      } catch {
        triggerHaptic('error');
        setVoiceBanner('Could not parse note. You can still edit items manually.');
      } finally {
        setIsParsing(false);
      }
    },
    [noteText, parseVoiceTranscript, populateDraftFromParsed]
  );

  const handleMicPress = async () => {
    if (isRecording) {
      setIsRecording(false);
      setVolumeLevel(0);
      stopListening();
      if (liveTranscript.trim()) {
        setNoteText(liveTranscript.trim());
        void handleParseNote(liveTranscript.trim());
      }
      return;
    }

    setVoiceBanner(null);
    setLiveTranscript('');
    setVolumeLevel(0.15);

    const started = await startListening({
      onPartial: (partial) => {
        setLiveTranscript(partial);
        setNoteText(partial);
      },
      onFinal: (finalText) => {
        setIsRecording(false);
        setVolumeLevel(0);
        setLiveTranscript(finalText);
        setNoteText(finalText);
        void handleParseNote(finalText);
      },
      onVolume: (level) => {
        setVolumeLevel(level);
      },
      onError: (msg) => {
        setIsRecording(false);
        setVolumeLevel(0);
        setVoiceBanner(msg);
      },
      onEnd: () => {
        setIsRecording(false);
        setVolumeLevel(0);
      },
    });

    if (started) {
      setIsRecording(true);
    } else {
      setIsRecording(false);
      setVolumeLevel(0);
    }
  };

  const handleSelectSample = (sample: SampleTradeNote) => {
    triggerHaptic('light');
    setVoiceBanner(null);
    setLiveTranscript(sample.transcript);
    setNoteText(sample.transcript);
    void handleParseNote(sample.transcript, 'sample');
  };

  const handleBlankInvoice = () => {
    triggerHaptic('light');
    setVoiceBanner(null);
    setSavedInvoiceId(null);
    setClientName('');
    setClientPhone('');
    setDueDays(7);
    setDueDate(addDaysIso(7));
    setJobSummary('');
    setDraftItems([makeBlankLineItem(0)]);
    setParseSource('manual');
    setShowDraft(true);
  };

  const handleSelectDueDays = (days: number) => {
    triggerHaptic('light');
    setDueDays(days);
    setDueDate(addDaysIso(days));
  };

  const handleItemChange = (updated: LineItem) => {
    setDraftItems((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleItemRemove = (id: string) => {
    setDraftItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      return next.length > 0 ? next : [makeBlankLineItem(0)];
    });
  };

  const handleAddItem = () => {
    triggerHaptic('light');
    setDraftItems((prev) => [...prev, makeBlankLineItem(prev.length)]);
  };

  const handleResetDraft = () => {
    triggerHaptic('light');
    setShowDraft(false);
    setSavedInvoiceId(null);
    setDraftItems([]);
  };

  const persistCurrentDraft = (): Invoice | null => {
    const cleanItems = draftItems.filter(
      (item) => item.description.trim() || item.unit_price_cents > 0
    );
    if (cleanItems.length === 0) {
      triggerHaptic('error');
      showAlert(
        'Add Line Items',
        'Enter at least one service, part, or fee before creating the invoice.'
      );
      return null;
    }

    if (savedInvoiceId) {
      const updated = updateInvoice(savedInvoiceId, {
        client_name: clientName.trim() || 'Valued Customer',
        client_phone: clientPhone.trim(),
        job_summary: jobSummary.trim() || noteText.trim(),
        line_items: cleanItems,
        tax_rate_percent: businessProfile.tax_rate_percent || 0,
        due_date: dueDate,
      });
      if (updated) return updated;
    }

    const result = createInvoice({
      client_name: clientName.trim() || 'Valued Customer',
      client_phone: clientPhone.trim(),
      job_summary: jobSummary.trim() || noteText.trim(),
      line_items: cleanItems,
      tax_rate_percent: businessProfile.tax_rate_percent || 0,
      due_date: dueDate,
      status: 'draft',
      parse_source: parseSource,
    });

    if (result.paywallRequired) {
      triggerHaptic('medium');
      router.push('/upgrade');
      return null;
    }

    if (!result.ok || !result.invoice) {
      triggerHaptic('error');
      showAlert('Invoice Error', result.error ?? 'Unable to save invoice.');
      return null;
    }

    setSavedInvoiceId(result.invoice.id);
    return result.invoice;
  };

  const handleDispatch = async (channel: 'pdf' | 'sms' | 'whatsapp') => {
    const persisted = persistCurrentDraft();
    if (!persisted) return;

    setDispatchBusy(channel);
    try {
      if (channel === 'pdf') {
        const res = await exportAndShareInvoicePdf(persisted, businessProfile);
        if (res.ok) {
          triggerHaptic('success');
        }
      } else if (channel === 'sms') {
        const res = await sendInvoiceViaSms(persisted, businessProfile);
        if (res.ok) {
          triggerHaptic('success');
          setDispatchBusy(null);
          const nextStatus = await confirmSentAfterCompose(persisted.invoice_number, res, persisted.status);
          if (nextStatus) setInvoiceStatus(persisted.id, nextStatus);
        }
      } else {
        const res = await sendInvoiceViaWhatsApp(persisted, businessProfile);
        if (res.ok) {
          triggerHaptic('success');
          setDispatchBusy(null);
          const nextStatus = await confirmSentAfterCompose(persisted.invoice_number, res, persisted.status);
          if (nextStatus) setInvoiceStatus(persisted.id, nextStatus);
        }
      }
    } finally {
      setDispatchBusy(null);
    }
  };

  const shopDisplayName =
    businessProfile.trade_name?.trim() || 'WORKVOICE';
  const cabSubtitle = businessProfile.owner_name?.trim()
    ? `${businessProfile.owner_name.trim()} • Cab Console`
    : 'Truck-Cab Voice Invoicer';

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.colors.bgCanvas }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {isFocused ? <StatusBar style="light" /> : null}
      <ScreenHeader
        variant="cab-dark"
        safeTop
        showBrandMark
        title={shopDisplayName}
        subtitle={cabSubtitle}
        rightAction={
          <QuotaFuelGauge
            plan={plan}
            invoicesCreatedCount={invoicesCreatedCount}
            onPress={() => router.push('/upgrade')}
            themeMode="dark"
            compact
            testID="voice-quota-gauge"
          />
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {!userId ? (
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                router.push('/settings');
              }}
              accessibilityRole="button"
              accessibilityLabel="Create an account so a tester grant can reach this phone"
              style={({ pressed }) => [
                styles.accountBanner,
                {
                  backgroundColor: theme.colors.bgAccentWash,
                  borderColor: theme.colors.accentPrimary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.label,
                  { color: theme.colors.accentPrimary },
                ]}
              >
                CREATE AN ACCOUNT
              </Text>
              <Text
                style={[
                  theme.typography.body,
                  { color: theme.colors.textPrimary },
                ]}
              >
                A tester grant reaches this phone only after you sign in. Until then you stay on the free invoice limit.
              </Text>
            </Pressable>
          ) : null}
          {/* Rugged Dark Glare-Shield Cab Console */}
          <View
            style={[
              styles.cabConsole,
              shadows.card,
              {
                backgroundColor: primitives.colors.cabCharcoal,
                borderColor: primitives.colors.brushedSteel,
              },
            ]}
          >
            <View style={styles.consoleTopBar}>
              <View style={styles.consoleSignalRow}>
                <View
                  style={[
                    styles.signalLed,
                    {
                      backgroundColor: isRecording
                        ? primitives.colors.overdueCrimsonLight
                        : primitives.colors.paidGreenLight,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.consoleLabel,
                    { fontFamily: theme.fonts.monoBold },
                  ]}
                >
                  {isRecording ? 'LIVE MIC ACTIVE' : 'CAB RADIO READY'}
                </Text>
              </View>
              <Text
                style={[
                  styles.nextTicketCode,
                  { fontFamily: theme.fonts.monoMedium },
                ]}
              >
                NEXT {previewInvoiceNumber}
              </Text>
            </View>

            <VoiceMicBeacon
              isRecording={isRecording}
              isParsing={isParsing}
              volumeLevel={volumeLevel}
              elapsedSeconds={elapsedSeconds}
              onPress={handleMicPress}
              hintText="Speak customer, hours, parts & terms — offline parser ready"
              themeMode="dark"
              testID="voice-mic-beacon"
            />

            {/* Live Transcript Readout */}
            {isRecording || liveTranscript ? (
              <View
                style={[
                  styles.transcriptBox,
                  {
                    backgroundColor: primitives.colors.forgedCarbon,
                    borderColor: isRecording
                      ? primitives.colors.highVisOrange
                      : primitives.colors.brushedSteel,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.transcriptLabel,
                    { fontFamily: theme.fonts.monoBold },
                  ]}
                >
                  {isRecording ? 'LIVE TRANSCRIPT' : 'CAPTURED NOTE'}
                </Text>
                <Text
                  style={[
                    styles.transcriptText,
                    { fontFamily: theme.fonts.sansMedium },
                  ]}
                >
                  {liveTranscript || 'Listening for speech…'}
                </Text>
              </View>
            ) : null}

            {voiceBanner ? (
              <View
                style={[
                  styles.bannerBox,
                  {
                    backgroundColor: primitives.colors.orangeWashDark,
                    borderColor: primitives.colors.orangeBorderDark,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bannerText,
                    { fontFamily: theme.fonts.sansMedium },
                  ]}
                >
                  {voiceBanner}
                </Text>
              </View>
            ) : null}

            {/* 3 Quick Sample Note Pills */}
            <View style={styles.sampleSection}>
              <View style={styles.sampleHeaderRow}>
                <Sparkles
                  size={iconSizes.xs}
                  color={primitives.colors.highVisOrange}
                  strokeWidth={iconSizes.strokeWidth}
                />
                <Text
                  style={[
                    styles.sampleHeader,
                    { fontFamily: theme.fonts.sansBold },
                  ]}
                >
                  TRY SAMPLE NOTE
                </Text>
              </View>
              <View style={styles.samplePillsRow}>
                {SAMPLE_TRADE_NOTES.map((sample) => {
                  const shortLabel =
                    SAMPLE_PILL_SHORT_LABELS[sample.trade] ?? sample.label;
                  return (
                    <Pressable
                      key={sample.id}
                      onPress={() => handleSelectSample(sample)}
                      android_ripple={{
                        color: 'rgba(249, 115, 22, 0.25)',
                        borderless: false,
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Load ${shortLabel} sample voice note`}
                      style={({ pressed }) => [
                        styles.samplePill,
                        {
                          backgroundColor: pressed
                            ? primitives.colors.brushedSteel
                            : primitives.colors.gunmetalCard,
                          borderColor: primitives.colors.slateStone,
                        },
                      ]}
                    >
                      <Wrench
                        size={14}
                        color={primitives.colors.signalOrangeLight}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                      <Text
                        style={[
                          styles.samplePillText,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        {shortLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Editable Job Note + Parse / Blank Actions */}
          <View
            style={[
              styles.noteCard,
              shadows.card,
              {
                backgroundColor: theme.colors.bgSurface,
                borderColor: theme.colors.borderDefault,
              },
            ]}
          >
            <View style={styles.noteHeaderRow}>
              <Text
                style={[
                  styles.sectionLabel,
                  {
                    color: theme.colors.textSecondary,
                    fontFamily: theme.fonts.sansBold,
                  },
                ]}
              >
                JOB NOTE / TRANSCRIPT
              </Text>
              {noteText.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setNoteText('');
                    setLiveTranscript('');
                  }}
                  hitSlop={hitTargets.defaultHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel="Clear job note text"
                  style={styles.clearLinkBtn}
                >
                  <Text
                    style={[
                      styles.clearLinkText,
                      {
                        color: theme.colors.textAccentLink,
                        fontFamily: theme.fonts.sansBold,
                      },
                    ]}
                  >
                    Clear
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <TextInput
              value={noteText}
              onChangeText={setNoteText}
              multiline
              placeholder="e.g. Invoice for Mike Johnson 555-234-5678, 2 hrs labor @ $95, copper valve $145, net 15"
              placeholderTextColor={theme.colors.textMuted}
              accessibilityLabel="Voice job note text input"
              style={[
                styles.noteInput,
                {
                  backgroundColor: theme.colors.bgInput,
                  borderColor: theme.colors.borderDefault,
                  color: theme.colors.textPrimary,
                  fontFamily: theme.fonts.sansMedium,
                },
              ]}
            />

            <View style={styles.noteActionsRow}>
              <View style={styles.actionFlexPrimary}>
                <IndustrialButton
                  label="Parse Note"
                  onPress={() => void handleParseNote()}
                  variant="primary"
                  icon={Cpu}
                  loading={isParsing}
                  fullWidth
                  testID="parse-note-button"
                />
              </View>
              <View style={styles.actionFlexSecondary}>
                <IndustrialButton
                  label="Blank Invoice"
                  onPress={handleBlankInvoice}
                  variant="secondary"
                  icon={FilePlus}
                  uppercase={false}
                  fullWidth
                  testID="blank-invoice-button"
                />
              </View>
            </View>
          </View>

          {/* Live Work-Order Ticket Card */}
          {showDraft ? (
            <View style={styles.ticketSection}>
              <PerforatedTicketCard
                ticketNumber={previewInvoiceNumber}
                shopName={businessProfile.trade_name || 'YOUR SHOP'}
                ticketDate={`DUE ${dueDate}`}
                surface="paper"
                headerRight={
                  <StatusStamp
                    status={savedInvoice?.status ?? 'draft'}
                    onPaper
                    tilted
                  />
                }
                testID="live-work-order-card"
              >
                {/* Parser Badge + Discard Draft */}
                <View style={styles.ticketMetaBar}>
                  <View style={styles.parseBadge}>
                    <Cpu
                      size={12}
                      color={primitives.colors.slateStone}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.parseBadgeText,
                        { fontFamily: theme.fonts.monoBold },
                      ]}
                    >
                      {formatParseBadge(parseSource)}
                    </Text>
                  </View>

                  <Pressable
                    onPress={handleResetDraft}
                    hitSlop={hitTargets.defaultHitSlop}
                    accessibilityRole="button"
                    accessibilityLabel="Close draft ticket"
                    style={styles.closeDraftBtn}
                  >
                    <X
                      size={16}
                      color={primitives.colors.mutedStone}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.closeDraftText,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      Reset
                    </Text>
                  </Pressable>
                </View>

                {savedInvoice ? (
                  <View style={styles.savedBanner}>
                    <CircleCheck
                      size={16}
                      color={primitives.colors.paidGreen}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.savedBannerText,
                        { fontFamily: theme.fonts.sansBold },
                      ]}
                    >
                      Saved to Ledger as {savedInvoice.invoice_number}
                    </Text>
                    <Pressable
                      onPress={() =>
                        router.push(`/invoice/${savedInvoice.id}`)
                      }
                      hitSlop={hitTargets.defaultHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel="Open saved invoice detail"
                    >
                      <Text
                        style={[
                          styles.savedViewLink,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        Open →
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {/* Client Name & Phone Inputs */}
                <View style={styles.paperFieldGroup}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    BILL TO (CUSTOMER)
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
                      placeholder="Customer or property name"
                      placeholderTextColor={primitives.colors.weatheredZinc}
                      accessibilityLabel="Customer name"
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
                    CUSTOMER PHONE (SMS / WHATSAPP)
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
                      accessibilityLabel="Customer phone number"
                      style={[
                        styles.paperInput,
                        { fontFamily: theme.fonts.monoMedium },
                      ]}
                    />
                  </View>
                </View>

                {/* Due-Days Selector */}
                <View style={styles.paperFieldGroup}>
                  <View style={styles.dueHeaderRow}>
                    <View style={styles.dueTitleRow}>
                      <Calendar
                        size={14}
                        color={primitives.colors.mutedStone}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                      <Text
                        style={[
                          styles.paperLabel,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        PAYMENT TERMS
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.dueDateReadout,
                        { fontFamily: theme.fonts.monoMedium },
                      ]}
                    >
                      {dueDate}
                    </Text>
                  </View>

                  <View style={styles.duePillsRow}>
                    {DUE_DAY_OPTIONS.map((opt) => {
                      const active = dueDays === opt.days;
                      return (
                        <Pressable
                          key={opt.label}
                          onPress={() => handleSelectDueDays(opt.days)}
                          android_ripple={{
                            color: 'rgba(24, 22, 20, 0.1)',
                            borderless: false,
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.duePill,
                            {
                              backgroundColor: active
                                ? primitives.colors.castIronInk
                                : primitives.colors.pureWhite,
                              borderColor: active
                                ? primitives.colors.castIronInk
                                : primitives.colors.galvanizedSteel,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.duePillText,
                              {
                                color: active
                                  ? primitives.colors.pureWhite
                                  : primitives.colors.castIronInk,
                                fontFamily: theme.fonts.sansBold,
                              },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Editable Line Items */}
                <View style={styles.itemsSection}>
                  <Text
                    style={[
                      styles.paperLabel,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    ITEMIZED WORK & PARTS ({draftItems.length})
                  </Text>

                  <View style={styles.itemsList}>
                    {draftItems.map((item, idx) => (
                      <LineItemRow
                        key={item.id}
                        item={item}
                        index={idx}
                        onChange={handleItemChange}
                        onRemove={handleItemRemove}
                        paperSurface
                      />
                    ))}
                  </View>

                  <IndustrialButton
                    label="Add Line Item"
                    onPress={handleAddItem}
                    variant="secondary"
                    icon={Plus}
                    uppercase={false}
                    fullWidth
                    themeMode="light"
                    testID="add-line-item-button"
                  />
                </View>

                {/* Tabular Totals Ledger */}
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
                      {formatCents(totals.subtotalCents)}
                    </Text>
                  </View>

                  <View style={styles.totalRow}>
                    <Text
                      style={[
                        styles.totalLabel,
                        { fontFamily: theme.fonts.sansMedium },
                      ]}
                    >
                      Tax ({businessProfile.tax_rate_percent || 0}%)
                    </Text>
                    <Text
                      style={[
                        styles.totalValue,
                        { fontFamily: theme.fonts.monoMedium },
                      ]}
                    >
                      {formatCents(totals.taxCents)}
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
                      {formatCents(totals.totalCents)}
                    </Text>
                  </View>
                </View>

                {/* 3 Oversized 56dp Dispatch Buttons */}
                <View style={styles.dispatchBlock}>
                  <IndustrialButton
                    label="Save & Share PDF"
                    onPress={() => void handleDispatch('pdf')}
                    variant="primary"
                    icon={FileText}
                    loading={dispatchBusy === 'pdf'}
                    disabled={dispatchBusy !== null && dispatchBusy !== 'pdf'}
                    fullWidth
                    themeMode="light"
                    testID="save-share-pdf-button"
                  />

                  <View style={styles.channelButtonsRow}>
                    <View style={styles.channelHalf}>
                      <IndustrialButton
                        label="Text SMS"
                        onPress={() => void handleDispatch('sms')}
                        variant="sms"
                        icon={MessageSquare}
                        loading={dispatchBusy === 'sms'}
                        disabled={
                          dispatchBusy !== null && dispatchBusy !== 'sms'
                        }
                        fullWidth
                        themeMode="light"
                        testID="send-sms-button"
                      />
                    </View>
                    <View style={styles.channelHalf}>
                      <IndustrialButton
                        label="WhatsApp"
                        onPress={() => void handleDispatch('whatsapp')}
                        variant="whatsapp"
                        icon={Send}
                        loading={dispatchBusy === 'whatsapp'}
                        disabled={
                          dispatchBusy !== null && dispatchBusy !== 'whatsapp'
                        }
                        fullWidth
                        themeMode="light"
                        testID="send-whatsapp-button"
                      />
                    </View>
                  </View>
                </View>
              </PerforatedTicketCard>
            </View>
          ) : null}

          {Platform.OS === 'web' ? (
            <View
              style={[
                styles.webFooter,
                { borderTopColor: theme.colors.borderDefault },
              ]}
            >
              <Text
                style={[
                  styles.webFooterText,
                  {
                    color: theme.colors.textMuted,
                    fontFamily: theme.fonts.sansMedium,
                  },
                ]}
              >
                WorkVoice • Built for solo tradespeople
              </Text>
              <View style={styles.webFooterLinks}>
                <Pressable
                  onPress={() => router.push('/privacy')}
                  accessibilityRole="link"
                  style={styles.webLinkBtn}
                >
                  <Text
                    style={[
                      styles.webLinkText,
                      {
                        color: theme.colors.textAccentLink,
                        fontFamily: theme.fonts.sansBold,
                      },
                    ]}
                  >
                    Privacy Policy
                  </Text>
                </Pressable>
                <Text style={{ color: theme.colors.textMuted }}>•</Text>
                <Pressable
                  onPress={() => router.push('/terms')}
                  accessibilityRole="link"
                  style={styles.webLinkBtn}
                >
                  <Text
                    style={[
                      styles.webLinkText,
                      {
                        color: theme.colors.textAccentLink,
                        fontFamily: theme.fonts.sansBold,
                      },
                    ]}
                  >
                    Terms of Service
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
  accountBanner: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.xs,
  },
  cabConsole: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.lg,
  },
  consoleTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  consoleSignalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  signalLed: {
    width: 8,
    height: 8,
    borderRadius: primitives.radii.full,
  },
  consoleLabel: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    color: primitives.colors.chalkWhite,
  },
  nextTicketCode: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: primitives.colors.signalOrangeLight,
    fontVariant: ['tabular-nums'],
  },
  transcriptBox: {
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.md,
    gap: primitives.space.xs,
  },
  transcriptLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: primitives.colors.highVisOrange,
  },
  transcriptText: {
    fontSize: 15,
    lineHeight: 22,
    color: primitives.colors.chalkWhite,
  },
  bannerBox: {
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.md,
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
    color: primitives.colors.chalkWhite,
  },
  sampleSection: {
    gap: primitives.space.sm,
    paddingTop: primitives.space.xs,
    borderTopWidth: primitives.borderWidth.hairline,
    borderTopColor: primitives.colors.brushedSteel,
  },
  sampleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs + 2,
  },
  sampleHeader: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    color: primitives.colors.brushedZinc,
  },
  samplePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.space.sm,
  },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs + 2,
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
  },
  samplePillText: {
    fontSize: 14,
    lineHeight: 18,
    color: primitives.colors.chalkWhite,
  },
  noteCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.md,
  },
  noteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
  },
  clearLinkBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: primitives.space.xs,
  },
  clearLinkText: {
    fontSize: 13,
    lineHeight: 18,
  },
  noteInput: {
    minHeight: 108,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.md,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  noteActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.space.sm,
  },
  actionFlexPrimary: {
    flex: 1.2,
    minWidth: 160,
  },
  actionFlexSecondary: {
    flex: 1,
    minWidth: 148,
  },
  ticketSection: {
    width: '100%',
  },
  ticketMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: primitives.space.md,
  },
  parseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs,
    paddingHorizontal: primitives.space.sm,
    paddingVertical: primitives.space.xs,
    backgroundColor: primitives.colors.cabConcrete,
    borderRadius: primitives.radii.xs,
    borderWidth: primitives.borderWidth.hairline,
    borderColor: primitives.colors.galvanizedSteel,
  },
  parseBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.5,
    color: primitives.colors.slateStone,
  },
  closeDraftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.sm,
  },
  closeDraftText: {
    fontSize: 13,
    lineHeight: 18,
    color: primitives.colors.mutedStone,
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
    backgroundColor: primitives.colors.paidGreenBgLight,
    borderColor: primitives.colors.paidGreen,
    borderWidth: primitives.borderWidth.structural,
    borderRadius: primitives.radii.sm,
    paddingHorizontal: primitives.space.md,
    paddingVertical: primitives.space.sm,
    marginBottom: primitives.space.md,
  },
  savedBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: primitives.colors.paidGreen,
  },
  savedViewLink: {
    fontSize: 13,
    lineHeight: 18,
    color: primitives.colors.safetyOrangeDeep,
  },
  paperFieldGroup: {
    gap: primitives.space.xs + 2,
    marginBottom: primitives.space.md,
  },
  paperLabel: {
    fontSize: 12,
    lineHeight: 16,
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
  dueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dueTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.xs,
  },
  dueDateReadout: {
    fontSize: 12,
    lineHeight: 16,
    color: primitives.colors.slateStone,
    fontVariant: ['tabular-nums'],
  },
  duePillsRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
    marginTop: primitives.space.xs,
  },
  duePill: {
    flex: 1,
    minHeight: hitTargets.minCompact,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: primitives.space.xs,
  },
  duePillText: {
    fontSize: 13,
    lineHeight: 16,
  },
  itemsSection: {
    gap: primitives.space.sm,
    marginTop: primitives.space.xs,
    marginBottom: primitives.space.lg,
  },
  itemsList: {
    gap: primitives.space.md,
  },
  totalsCard: {
    borderTopWidth: primitives.borderWidth.heavy,
    borderTopColor: primitives.colors.castIronInk,
    paddingTop: primitives.space.md,
    gap: primitives.space.xs + 2,
    marginBottom: primitives.space.lg,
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
  dispatchBlock: {
    gap: primitives.space.sm,
  },
  channelButtonsRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  channelHalf: {
    flex: 1,
  },
  webFooter: {
    marginTop: primitives.space.md,
    paddingTop: primitives.space.lg,
    borderTopWidth: primitives.borderWidth.hairline,
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  webFooterText: {
    fontSize: 13,
    lineHeight: 18,
  },
  webFooterLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
  },
  webLinkBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: primitives.space.xs,
  },
  webLinkText: {
    fontSize: 14,
    lineHeight: 18,
  },
  webCabWrapper: {
    flex: 1,
  },
  webCabTopStrip: {
    backgroundColor: drekiColors.obsidian,
    borderBottomWidth: 1,
    borderBottomColor: drekiColors.dragonGold,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  webCabBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  webCabMark: {
    width: 24,
    height: 24,
    borderRadius: 4,
  },
  webCabTitle: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: 1.0,
    color: drekiColors.ivory,
  },
  webCabBackBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: drekiColors.charcoal,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  webCabBackText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: drekiColors.dragonGoldLight,
  },
});

