import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MessageSquarePlus,
  Mic,
  ShieldCheck,
  Wrench,
} from 'lucide-react-native';

import {
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';
import type { BetaPublicSummary } from '../../lib/betaApi';
import { calculateInvoiceTotals, formatCents } from '../../lib/invoiceMath';
import {
  parseVoiceInvoiceLocal,
  SAMPLE_TRADE_NOTES,
} from '../../lib/voiceParser';

export interface HeroTicketDemoProps {
  summary: BetaPublicSummary | null;
  onClaimAccess: () => void;
  onLogFeedback: () => void;
}

const PRESET_TABS = [
  { id: 'sample-plumber', label: 'Plumbing' },
  { id: 'sample-electrician', label: 'Electrical' },
  { id: 'sample-hvac', label: 'HVAC' },
] as const;

export function HeroTicketDemo({
  summary,
  onClaimAccess,
  onLogFeedback,
}: HeroTicketDemoProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 940;
  const isCompact = width < 480;

  const [selectedSampleId, setSelectedSampleId] = useState<string>('sample-plumber');

  const activeSample = useMemo(
    () =>
      SAMPLE_TRADE_NOTES.find((item) => item.id === selectedSampleId) ??
      SAMPLE_TRADE_NOTES[0],
    [selectedSampleId]
  );

  const parsedDemo = useMemo(
    () => parseVoiceInvoiceLocal(activeSample.transcript),
    [activeSample.transcript]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(parsedDemo.lineItems, 0),
    [parsedDemo.lineItems]
  );

  const crewCounterText = useMemo(() => {
    if (!summary || !summary.ok) {
      return 'Founding Field Crew · 100 Spots Open';
    }
    const claimed = Math.max(0, summary.registeredCrewCount);
    const cap = summary.foundingCap || 100;
    return claimed > 0
      ? `Founding Field Crew · ${claimed} / ${cap} Spots Claimed`
      : `Founding Field Crew · ${cap} Spots Open`;
  }, [summary]);

  return (
    <View style={[styles.heroGrid, isDesktop && styles.heroGridDesktop]}>
      {/* Left Column — Authoritative Dreki Messaging */}
      <View style={[styles.leftCol, isDesktop && styles.leftColDesktop]}>
        <View style={styles.kickerBadge}>
          <ShieldCheck size={14} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
          <Text style={drekiTypography.kicker}>
            VETERAN-BUILT FIELD SOFTWARE · ANDROID + iOS BETA
          </Text>
        </View>

        <Text
          accessibilityRole="header"
          style={[
            styles.headline,
            isCompact ? styles.headlineCompact : isDesktop ? styles.headlineDesktop : null,
          ]}
        >
          Speak the Job in the Cab. Send the Invoice Before You Shift Into Drive.
        </Text>

        <Text style={styles.subhead}>
          Built by a U.S. Army veteran for 1-truck tradespeople tired of $199/mo fleet
          software and Sunday-night paperwork. Works offline in concrete basements.
        </Text>

        <View style={styles.trustRow}>
          <View style={styles.trustPill}>
            <CheckCircle2 size={14} color={drekiColors.victoryGreenLight} strokeWidth={2} />
            <Text style={styles.trustPillText}>{crewCounterText}</Text>
          </View>
          <View style={styles.trustPill}>
            <Cpu size={14} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
            <Text style={styles.trustPillText}>No Credit Card · Direct Beta Access</Text>
          </View>
        </View>

        <View style={styles.ctaRow}>
          <Pressable
            onPress={onClaimAccess}
            accessibilityRole="button"
            accessibilityLabel="Claim free founding access"
            style={({ pressed }) => [
              styles.primaryCta,
              pressed && styles.primaryCtaPressed,
            ]}
          >
            <Text style={styles.primaryCtaText}>CLAIM FREE FOUNDING ACCESS</Text>
            <ArrowRight size={17} color={drekiColors.obsidian} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            onPress={onLogFeedback}
            accessibilityRole="button"
            accessibilityLabel="Log field feedback"
            style={({ pressed }) => [
              styles.secondaryCta,
              pressed && styles.secondaryCtaPressed,
            ]}
          >
            <MessageSquarePlus
              size={16}
              color={drekiColors.dragonGoldLight}
              strokeWidth={1.75}
            />
            <Text style={styles.secondaryCtaText}>LOG FIELD FEEDBACK</Text>
          </Pressable>
        </View>
      </View>

      {/* Right Column — Live 12-Second Trade Ticket Demo */}
      <View style={[styles.rightCol, isDesktop && styles.rightColDesktop]}>
        <View style={[drekiCardStyles.goldTopCard, styles.demoConsole]}>
          <View style={styles.demoHeader}>
            <View style={styles.demoStatusRow}>
              <View style={styles.liveDot} />
              <Text style={styles.demoKicker}>12-SECOND VOICE TICKET DEMO</Text>
            </View>
            <View style={styles.parserTag}>
              <Cpu size={12} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
              <Text style={styles.parserTagText}>LIVE PARSER</Text>
            </View>
          </View>

          {/* 3 Trade Presets */}
          <View style={styles.presetsRow}>
            {PRESET_TABS.map((preset) => {
              const active = preset.id === activeSample.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => setSelectedSampleId(preset.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.presetPill, active && styles.presetPillActive]}
                >
                  <Wrench
                    size={13}
                    color={active ? drekiColors.dragonGoldLight : drekiColors.smokeLight}
                    strokeWidth={1.75}
                  />
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Spoken Cab Transcript */}
          <View style={styles.transcriptBox}>
            <View style={styles.transcriptHeader}>
              <Mic size={13} color={drekiColors.emberOrange} strokeWidth={2} />
              <Text style={styles.transcriptLabel}>SPOKEN IN THE CAB</Text>
            </View>
            <Text style={styles.transcriptQuote}>“{activeSample.transcript}”</Text>
          </View>

          {/* Generated Shop Ticket Preview */}
          <View style={styles.ticketPaper}>
            <View style={styles.ticketTopRow}>
              <View>
                <Text style={styles.ticketNumber}>INV-2026-042</Text>
                <Text style={styles.ticketClient}>
                  BILL TO: {parsedDemo.clientName || 'Valued Customer'}
                </Text>
                {parsedDemo.clientPhone ? (
                  <Text style={styles.ticketPhone}>{parsedDemo.clientPhone}</Text>
                ) : null}
              </View>
              <View style={styles.ticketRightMeta}>
                <View style={styles.ticketStatusStamp}>
                  <Text style={styles.ticketStatusText}>READY TO SEND</Text>
                </View>
                <Text style={styles.ticketDue}>
                  {parsedDemo.dueDays === 0
                    ? 'DUE ON RECEIPT'
                    : `NET ${parsedDemo.dueDays} · ${parsedDemo.dueDate}`}
                </Text>
              </View>
            </View>

            <View style={styles.ticketDivider} />

            <View style={styles.lineItemsWrap}>
              {parsedDemo.lineItems.map((item) => {
                const lineTotalCents = Math.round(item.quantity * item.unit_price_cents);
                const qtyLabel = Number.isInteger(item.quantity)
                  ? String(item.quantity)
                  : item.quantity.toFixed(1);
                return (
                  <View key={item.id} style={styles.lineItemRow}>
                    <View style={styles.lineItemDescCol}>
                      <Text style={styles.lineItemCat}>
                        {item.category.toUpperCase()}
                      </Text>
                      <Text style={styles.lineItemDesc} numberOfLines={2}>
                        {item.description}
                      </Text>
                    </View>
                    <View style={styles.lineItemMathCol}>
                      <Text style={styles.lineItemRate}>
                        {qtyLabel} × {formatCents(item.unit_price_cents)}
                      </Text>
                      <Text style={styles.lineItemTotal}>
                        {formatCents(lineTotalCents)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.ticketTotalBar}>
              <Text style={styles.ticketTotalLabel}>TOTAL DUE</Text>
              <Text style={styles.ticketTotalAmount}>
                {formatCents(totals.totalCents)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroGrid: {
    flexDirection: 'column',
    gap: 32,
    paddingTop: 20,
    paddingBottom: 16,
  },
  heroGridDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 40,
    paddingTop: 32,
    paddingBottom: 24,
  },
  leftCol: {
    gap: 18,
  },
  leftColDesktop: {
    flex: 1.08,
  },
  rightCol: {
    width: '100%',
  },
  rightColDesktop: {
    flex: 0.92,
  },
  kickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
  },
  headline: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 40,
    lineHeight: 49,
    letterSpacing: 0.6,
    color: drekiColors.ivory,
  },
  headlineCompact: {
    fontSize: 30,
    lineHeight: 38,
  },
  headlineDesktop: {
    fontSize: 46,
    lineHeight: 56,
  },
  subhead: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 17,
    lineHeight: 27,
    color: drekiColors.smokeLight,
    maxWidth: 560,
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: drekiColors.charcoal,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
  },
  trustPillText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.ivory,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  primaryCta: {
    minHeight: 52,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.emberOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryCtaPressed: {
    backgroundColor: drekiColors.emberOrangeHover,
    opacity: 0.94,
  },
  primaryCtaText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: drekiColors.obsidian,
  },
  secondaryCta: {
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  secondaryCtaPressed: {
    backgroundColor: drekiColors.dragonGold10,
  },
  secondaryCtaText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.0,
    textTransform: 'uppercase',
    color: drekiColors.dragonGoldLight,
  },
  demoConsole: {
    padding: 18,
    gap: 14,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  demoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: drekiColors.emberOrange,
  },
  demoKicker: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.1,
    color: drekiColors.ivory,
  },
  parserTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
  },
  parserTagText: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    color: drekiColors.dragonGoldLight,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  presetPillActive: {
    backgroundColor: drekiColors.dragonGold16,
    borderColor: drekiColors.dragonGold,
  },
  presetText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
  },
  presetTextActive: {
    color: drekiColors.dragonGoldLight,
  },
  transcriptBox: {
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    padding: 12,
    gap: 6,
  },
  transcriptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  transcriptLabel: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.0,
    color: drekiColors.emberOrange,
  },
  transcriptQuote: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 20,
    color: drekiColors.ivory,
  },
  ticketPaper: {
    backgroundColor: drekiColors.ticketPaper,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    padding: 16,
    gap: 12,
  },
  ticketTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  ticketNumber: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 15,
    lineHeight: 20,
    color: drekiColors.ticketInk,
    fontVariant: ['tabular-nums'],
  },
  ticketClient: {
    fontFamily: drekiFonts.interBold,
    fontSize: 14,
    lineHeight: 19,
    color: drekiColors.ticketInk,
    marginTop: 2,
  },
  ticketPhone: {
    fontFamily: drekiFonts.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    color: drekiColors.ticketMuted,
    fontVariant: ['tabular-nums'],
  },
  ticketRightMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  ticketStatusStamp: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(45, 122, 79, 0.14)',
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen,
  },
  ticketStatusText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.7,
    color: drekiColors.victoryGreen,
  },
  ticketDue: {
    fontFamily: drekiFonts.monoMedium,
    fontSize: 11,
    lineHeight: 15,
    color: drekiColors.ticketMuted,
    fontVariant: ['tabular-nums'],
  },
  ticketDivider: {
    height: 1,
    backgroundColor: drekiColors.ticketRule,
  },
  lineItemsWrap: {
    gap: 8,
  },
  lineItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(24, 22, 20, 0.08)',
  },
  lineItemDescCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  lineItemCat: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 10,
    lineHeight: 14,
    color: drekiColors.dragonGold,
    backgroundColor: 'rgba(155, 123, 63, 0.14)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  lineItemDesc: {
    flex: 1,
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.ticketInk,
  },
  lineItemMathCol: {
    alignItems: 'flex-end',
  },
  lineItemRate: {
    fontFamily: drekiFonts.monoMedium,
    fontSize: 11,
    lineHeight: 15,
    color: drekiColors.ticketMuted,
    fontVariant: ['tabular-nums'],
  },
  lineItemTotal: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 14,
    lineHeight: 18,
    color: drekiColors.ticketInk,
    fontVariant: ['tabular-nums'],
  },
  ticketTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 8,
    borderTopWidth: 2,
    borderTopColor: drekiColors.ticketInk,
  },
  ticketTotalLabel: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.9,
    color: drekiColors.ticketInk,
  },
  ticketTotalAmount: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 22,
    lineHeight: 28,
    color: drekiColors.ticketInk,
    fontVariant: ['tabular-nums'],
  },
});

export default HeroTicketDemo;
