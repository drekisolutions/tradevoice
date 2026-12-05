import React from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Flame } from 'lucide-react-native';

import {
  WORKVOICE_LINKS,
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';

export function DrekiForgeFooter() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  return (
    <View style={styles.footerWrap}>
      <View style={[drekiCardStyles.forgeLeftCard, styles.forgeCard]}>
        <View style={styles.forgeHeaderRow}>
          <View style={styles.forgeKickerRow}>
            <Flame size={15} color={drekiColors.dragonGoldLight} strokeWidth={1.75} />
            <Text style={drekiTypography.kicker}>FROM THE DREKI SOLUTIONS FORGE</Text>
          </View>
        </View>

        <View style={[styles.forgeGrid, isWide && styles.forgeGridWide]}>
          <View style={[styles.toolCard, isWide && styles.toolCardHalf]}>
            <Text style={styles.toolName}>WORKVOICE</Text>
            <Text style={styles.toolDesc}>
              1-truck voice-to-PDF billing, offline invoice parser &amp; 2-tap missed-call
              saves for solo trades on Android + iOS.
            </Text>
          </View>
        </View>
      </View>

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
            {/* Business postal address. Draft: Brett confirms before merge. */}
            <Text style={styles.subWordmark} accessibilityLabel="Business postal address">
              13174 Hill Hwy, Manitou Beach, MI 49253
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
  toolName: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.9,
    color: drekiColors.ivory,
  },
  toolDesc: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 21,
    color: drekiColors.smokeLight,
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
