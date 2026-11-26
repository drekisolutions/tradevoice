import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowUpRight, CheckCircle2, Flame } from 'lucide-react-native';

import {
  WORKVOICE_LINKS,
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';
import {
  normalizeEmail,
  submitRoofbidInterest,
  type BetaLocalSession,
} from '../../lib/betaApi';

export interface DrekiForgeFooterProps {
  session: BetaLocalSession | null;
}

export function DrekiForgeFooter({ session }: DrekiForgeFooterProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [briefEmail, setBriefEmail] = useState(session?.tester.email ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(
    Boolean(session?.tester.interestedInRoofbid)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestBrief = async () => {
    const clean = normalizeEmail(briefEmail || session?.tester.email || '');
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Enter a valid work email so we can send the RoofBid brief.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await submitRoofbidInterest({
        email: clean,
        companyName: session?.tester.shopName,
        testerToken: session?.testerToken,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not save your request. Try again shortly.');
        return;
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.footerWrap}>
      {/* Subtle RoofBid AI Placement #3 — "From the Dreki Solutions Forge" */}
      <View style={[drekiCardStyles.forgeLeftCard, styles.forgeCard]}>
        <View style={styles.forgeHeaderRow}>
          <View style={styles.forgeKickerRow}>
            <Flame size={15} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
            <Text style={drekiTypography.kicker}>FROM THE DREKI SOLUTIONS FORGE</Text>
          </View>
          <Pressable
            onPress={() => void Linking.openURL(WORKVOICE_LINKS.roofbidUrl)}
            accessibilityRole="link"
            style={styles.externalLink}
          >
            <Text style={styles.externalLinkText}>Explore RoofBid AI</Text>
            <ArrowUpRight size={14} color={drekiColors.dragonGoldLight} strokeWidth={2} />
          </Pressable>
        </View>

        <View style={[styles.forgeGrid, isWide && styles.forgeGridWide]}>
          <View style={[styles.toolCard, isWide && styles.toolCardHalf]}>
            <Text style={styles.toolName}>WORKVOICE</Text>
            <Text style={styles.toolDesc}>
              1-truck voice-to-PDF billing, offline invoice parser &amp; 2-tap missed-call
              saves for solo trades on Android + iOS.
            </Text>
          </View>

          <View style={[styles.toolCard, isWide && styles.toolCardHalf]}>
            <View style={styles.toolHeaderRow}>
              <Text style={styles.toolName}>ROOFBID AI</Text>
              <View style={styles.spotsTag}>
                <Text style={styles.spotsTagText}>5 FOUNDING SPOTS</Text>
              </View>
            </View>
            <Text style={styles.toolDesc}>
              Calibrated roof estimation worksheets, pitch/waste margin controls &amp; bid
              operations built for roofing contractors.
            </Text>
          </View>
        </View>

        {/* Inline 1-Field RoofBid Founding Brief Quick-Capture */}
        <View style={styles.captureBlock}>
          {submitted ? (
            <View style={styles.confirmedBanner}>
              <CheckCircle2
                size={16}
                color={drekiColors.victoryGreenLight}
                strokeWidth={2}
              />
              <Text style={styles.confirmedText}>
                RoofBid AI Founding Brief request recorded. We&apos;ll send calibrated demo
                details directly to your inbox.
              </Text>
            </View>
          ) : (
            <View style={[styles.captureRow, isWide && styles.captureRowWide]}>
              <TextInput
                value={briefEmail}
                onChangeText={setBriefEmail}
                placeholder="Your email for the RoofBid AI Founding Brief"
                placeholderTextColor={drekiColors.smoke}
                keyboardType="email-address"
                autoCapitalize="none"
                accessibilityLabel="Email for RoofBid AI Founding Brief"
                style={[styles.emailInput, isWide && styles.emailInputWide]}
              />
              <Pressable
                onPress={() => void handleRequestBrief()}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Send me the RoofBid Founding Brief"
                style={({ pressed }) => [
                  styles.briefBtn,
                  pressed && styles.briefBtnPressed,
                  submitting && styles.briefBtnDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={drekiColors.obsidian} />
                ) : (
                  <Text style={styles.briefBtnText}>
                    SEND ME THE ROOFBID FOUNDING BRIEF
                  </Text>
                )}
              </Pressable>
            </View>
          )}
          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
        </View>
      </View>

      {/* Legal & Brand Footer */}
      <View style={styles.legalBar}>
        <View style={styles.brandLockup}>
          <Image
            source={require('../../assets/dreki-mark.png')}
            style={styles.markImg}
            accessibilityLabel="Dreki Solutions Dragon Mark"
          />
          <View>
            <Text style={styles.wordmark}>DREKI SOLUTIONS LLC</Text>
            <Text style={styles.subWordmark}>
              Veteran-Owned · Smarter Tools. Unfair Results.
            </Text>
          </View>
        </View>

        <View style={styles.legalLinks}>
          <Pressable
            onPress={() =>
              void Linking.openURL(`mailto:${WORKVOICE_LINKS.supportEmail}`)
            }
            accessibilityRole="link"
            style={styles.legalBtn}
          >
            <Text style={styles.legalLinkText}>{WORKVOICE_LINKS.supportEmail}</Text>
          </Pressable>
          <Text style={styles.dot}>·</Text>
          <Pressable
            onPress={() => router.push('/privacy')}
            accessibilityRole="link"
            style={styles.legalBtn}
          >
            <Text style={styles.legalLinkText}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.dot}>·</Text>
          <Pressable
            onPress={() => router.push('/terms')}
            accessibilityRole="link"
            style={styles.legalBtn}
          >
            <Text style={styles.legalLinkText}>Terms of Service</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerWrap: {
    gap: 28,
    paddingBottom: 32,
  },
  forgeCard: {
    padding: 22,
    gap: 16,
  },
  forgeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  forgeKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  externalLink: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  externalLinkText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.dragonGoldLight,
  },
  forgeGrid: {
    flexDirection: 'column',
    gap: 12,
  },
  forgeGridWide: {
    flexDirection: 'row',
    gap: 16,
  },
  toolCard: {
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    padding: 16,
    gap: 6,
  },
  toolCardHalf: {
    flex: 1,
  },
  toolHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  toolName: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.9,
    color: drekiColors.ivory,
  },
  spotsTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
  },
  spotsTagText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.7,
    color: drekiColors.dragonGoldLight,
  },
  toolDesc: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 21,
    color: drekiColors.smokeLight,
  },
  captureBlock: {
    gap: 8,
  },
  captureRow: {
    flexDirection: 'column',
    gap: 10,
  },
  captureRowWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emailInput: {
    minHeight: 48,
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    paddingHorizontal: 14,
    fontFamily: drekiFonts.interRegular,
    fontSize: 16,
    color: drekiColors.ivory,
  },
  emailInputWide: {
    flex: 1,
  },
  briefBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: drekiColors.dragonGoldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  briefBtnPressed: {
    opacity: 0.9,
  },
  briefBtnDisabled: {
    opacity: 0.7,
  },
  briefBtnText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.9,
    color: drekiColors.obsidian,
  },
  confirmedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: drekiColors.victoryGreen15,
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen35,
  },
  confirmedText: {
    flex: 1,
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.ivory,
  },
  errorText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.crimsonLight,
  },
  legalBar: {
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: drekiColors.hairline,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markImg: {
    width: 34,
    height: 34,
    borderRadius: 6,
  },
  wordmark: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.2,
    color: drekiColors.dragonGoldLight,
  },
  subWordmark: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 12,
    lineHeight: 16,
    color: drekiColors.smokeLight,
  },
  legalLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  legalBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  legalLinkText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
  },
  dot: {
    color: drekiColors.smoke,
  },
});

export default DrekiForgeFooter;
