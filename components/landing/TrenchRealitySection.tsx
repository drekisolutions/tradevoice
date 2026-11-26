import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  CheckCircle2,
  Clock,
  Layers,
  PhoneMissed,
  WifiOff,
} from 'lucide-react-native';

import {
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';

const PILLARS = [
  {
    id: 'sunday-paperwork',
    icon: Clock,
    title: 'No More Sunday-Night Paperwork',
    body: 'Speak the customer name, hours, parts, and trip fee before you pull out of the driveway. WorkVoice turns raw cab audio into a clean, line-item PDF in under 20 seconds.',
  },
  {
    id: 'offline-engine',
    icon: WifiOff,
    title: 'Basement-Proof Offline Engine',
    body: 'No cell signal in a concrete basement or rural county? Our deterministic on-device invoice parser works offline first and syncs cleanly when you hit the highway.',
  },
  {
    id: 'lead-saver',
    icon: PhoneMissed,
    title: '2-Tap Missed-Call Lead Saver',
    body: 'Stop losing callbacks while your hands are full. Launch proven SMS or WhatsApp job-save replies in two taps without invasive call-log or inbox scraping.',
  },
] as const;

const BATTLE_TESTED_TODAY = [
  'Voice & text dictation to itemized PDF shop tickets',
  'Offline deterministic parser for basements & dead zones',
  'Paid / sent / overdue invoice ledger with tax & net terms',
  '2-tap missed-call SMS & WhatsApp lead recovery templates',
  'Optional encrypted cloud backup & cross-device sync',
] as const;

const NEXT_UP_ROADMAP = [
  'QuickBooks Online & Stripe / Square payment sync',
  'Saved parts & flat-rate supply house pricebooks',
  'Before/after jobsite photo attachments on PDFs',
  'RoofBid AI scope-to-invoice handoff for roofing crews',
] as const;

export function TrenchRealitySection() {
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  return (
    <View style={styles.section}>
      <View style={styles.headerBlock}>
        <Text style={drekiTypography.kicker}>TRENCH REALITY · BUILT FOR 1-RIG OPERATORS</Text>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Built for the Driveway, Not a Corporate Desk
        </Text>
      </View>

      <View style={[styles.cardsGrid, isWide && styles.cardsGridWide]}>
        {PILLARS.map((card) => {
          const IconComponent = card.icon;
          return (
            <View
              key={card.id}
              style={[
                drekiCardStyles.goldTopCard,
                styles.pillarCard,
                isWide && styles.pillarCardWide,
              ]}
            >
              <View style={styles.iconBox}>
                <IconComponent
                  size={22}
                  color={drekiColors.dragonGoldLight}
                  strokeWidth={1.75}
                />
              </View>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardBody}>{card.body}</Text>
            </View>
          );
        })}
      </View>

      {/* Honest Field Status Strip */}
      <View style={[styles.statusStrip, isWide && styles.statusStripWide]}>
        <View style={[styles.statusCol, isWide && styles.statusColHalf]}>
          <View style={styles.statusHeader}>
            <View style={styles.badgeGreen}>
              <CheckCircle2 size={13} color={drekiColors.victoryGreenLight} strokeWidth={2} />
              <Text style={styles.badgeGreenText}>BATTLE-TESTED TODAY</Text>
            </View>
          </View>
          <View style={styles.listStack}>
            {BATTLE_TESTED_TODAY.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <View style={styles.bulletDotGreen} />
                <Text style={styles.bulletText}>{line}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.divider, isWide && styles.dividerVertical]} />

        <View style={[styles.statusCol, isWide && styles.statusColHalf]}>
          <View style={styles.statusHeader}>
            <View style={styles.badgeGold}>
              <Layers size={13} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
              <Text style={styles.badgeGoldText}>NEXT UP FROM FIELD CREW VOTES</Text>
            </View>
          </View>
          <View style={styles.listStack}>
            {NEXT_UP_ROADMAP.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <View style={styles.bulletDotGold} />
                <Text style={styles.bulletText}>{line}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 24,
  },
  headerBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: drekiFonts.cinzelRegular,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 0.4,
    color: drekiColors.ivory,
  },
  cardsGrid: {
    flexDirection: 'column',
    gap: 16,
  },
  cardsGridWide: {
    flexDirection: 'row',
    gap: 18,
  },
  pillarCard: {
    padding: 22,
    gap: 12,
  },
  pillarCardWide: {
    flex: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 19,
    lineHeight: 26,
    color: drekiColors.ivory,
  },
  cardBody: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 15,
    lineHeight: 23,
    color: drekiColors.smokeLight,
  },
  statusStrip: {
    backgroundColor: drekiColors.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
    padding: 22,
    gap: 20,
  },
  statusStripWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 24,
  },
  statusCol: {
    gap: 12,
  },
  statusColHalf: {
    flex: 1,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: drekiColors.victoryGreen15,
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen35,
  },
  badgeGreenText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    color: drekiColors.victoryGreenLight,
  },
  badgeGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
  },
  badgeGoldText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    color: drekiColors.dragonGoldLight,
  },
  listStack: {
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDotGreen: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: drekiColors.victoryGreenLight,
    marginTop: 8,
  },
  bulletDotGold: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: drekiColors.dragonGoldLight,
    marginTop: 8,
  },
  bulletText: {
    flex: 1,
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 21,
    color: drekiColors.ivory,
  },
  divider: {
    height: 1,
    backgroundColor: drekiColors.hairline,
  },
  dividerVertical: {
    width: 1,
    height: 'auto',
  },
});

export default TrenchRealitySection;
