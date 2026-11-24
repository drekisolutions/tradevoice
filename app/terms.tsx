import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Mail, Scale } from 'lucide-react-native';

import {
  IndustrialButton,
  ScreenHeader,
  triggerHaptic,
  useTradeTheme,
} from '../components';
import {
  hitTargets,
  iconSizes,
  layout,
  primitives,
  shadows,
} from '../constants/theme';

const EFFECTIVE_DATE = 'March 1, 2026';
const SUPPORT_EMAIL = 'dreki.solutions@gmail.com';

const TERMS_SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body:
      'By downloading or using TradeVoice, you agree to these Terms of Service with Moser Holdings LLC / Dreki Solutions ("we", "us", "our"). If you do not agree, do not use the App.',
  },
  {
    title: '2. Free Tier & Google Play Subscriptions',
    body:
      'TradeVoice includes 2 free created invoices so you can test the full voice-to-PDF workflow. Unlimited invoicing, payment reminders, custom missed-call templates, Lead-Save History, and cloud sync require an active TradeVoice Pro subscription ($129.00/year with a 3-day free trial, or $14.99/month, or localized pricing displayed in Google Play).',
  },
  {
    title: '3. Auto-Renewal & Cancellation',
    body:
      'Subscriptions are billed through your Google Play account and renew automatically unless canceled at least 24 hours before the end of the current trial or billing period. You can manage or cancel your subscription anytime in the Google Play Store app under Payments & subscriptions → Subscriptions. Uninstalling the App does not cancel a Google Play subscription.',
  },
  {
    title: '4. Invoicing, Tax & Trade Licensing Disclaimer',
    body:
      'TradeVoice is a productivity tool designed to help solo tradespeople draft invoices and customer replies faster. Automated voice transcription and line-item parsing (both local and AI-assisted) may misinterpret spoken amounts, quantities, tax rates, or customer details.\n\nYou are solely responsible for reviewing and verifying all invoice line items, unit prices, subtotal and sales tax calculations, payment links, contract terms, and compliance with applicable state/local contractor licensing and tax laws before sending any invoice or PDF to a customer.',
  },
  {
    title: '5. Acceptable Use',
    body:
      'You agree to use TradeVoice only for lawful business invoicing and legitimate customer communications. You must not use the App or its SMS/WhatsApp templates to send unsolicited bulk spam or unlawful messages.',
  },
  {
    title: '6. Disclaimer of Warranties & Limitation of Liability',
    body:
      'TradeVoice is provided "as is" and "as available" without warranties of any kind. To the maximum extent permitted by law, Moser Holdings LLC / Dreki Solutions shall not be liable for any indirect, incidental, lost-profit, or consequential damages arising from invoice errors, missed communications, or service interruptions, and our aggregate liability shall not exceed the subscription fees paid by you in the 12 months preceding the claim.',
  },
  {
    title: '7. Contact',
    body:
      'Questions about billing, support, or these Terms may be sent to dreki.solutions@gmail.com.',
  },
] as const;

export default function TermsOfServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme();

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.bgCanvas }]}>
      <ScreenHeader
        title="TERMS OF SERVICE"
        subtitle={`TradeVoice • Effective ${EFFECTIVE_DATE}`}
        safeTop
        leftAction={
          <Pressable
            onPress={handleBack}
            hitSlop={hitTargets.defaultHitSlop}
            android_ripple={{ color: theme.colors.ripple, borderless: true }}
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

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
      >
        <View style={styles.innerContainer}>
          <View
            style={[
              styles.metaBanner,
              {
                backgroundColor: primitives.colors.cabCharcoal,
                borderColor: primitives.colors.brushedSteel,
              },
            ]}
          >
            <Scale
              size={iconSizes.md}
              color={primitives.colors.highVisOrange}
              strokeWidth={iconSizes.strokeWidth}
            />
            <View style={styles.metaTextWrap}>
              <Text
                style={[
                  styles.metaTitle,
                  { fontFamily: theme.fonts.displayBold },
                ]}
              >
                MOSER HOLDINGS LLC / DREKI SOLUTIONS
              </Text>
              <Text
                style={[
                  styles.metaSubtitle,
                  { fontFamily: theme.fonts.monoMedium },
                ]}
              >
                TradeVoice Service Agreement • {SUPPORT_EMAIL}
              </Text>
            </View>
          </View>

          {TERMS_SECTIONS.map((sec) => (
            <View
              key={sec.title}
              style={[
                styles.sectionCard,
                shadows.card,
                {
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderDefault,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.cardTitle,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {sec.title}
              </Text>
              <Text
                style={[
                  theme.typography.body,
                  { color: theme.colors.textSecondary },
                ]}
              >
                {sec.body}
              </Text>
            </View>
          ))}

          <IndustrialButton
            label={`Contact Support (${SUPPORT_EMAIL})`}
            variant="dark"
            icon={Mail}
            fullWidth
            uppercase={false}
            onPress={() =>
              void Linking.openURL(
                `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                  'TradeVoice Support Inquiry'
                )}`
              )
            }
          />
        </View>
      </ScrollView>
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
  backBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.lg,
  },
  innerContainer: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: primitives.space.md,
  },
  metaBanner: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
  },
  metaTextWrap: {
    flex: 1,
    gap: 2,
  },
  metaTitle: {
    color: primitives.colors.chalkWhite,
    fontSize: 18,
    letterSpacing: 0.4,
  },
  metaSubtitle: {
    color: primitives.colors.brushedZinc,
    fontSize: 12,
  },
  sectionCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.sm,
  },
});
