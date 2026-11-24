import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Mail, ShieldCheck, Trash2 } from 'lucide-react-native';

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

const PRIVACY_SECTIONS = [
  {
    title: '1. Operator & Contact Information',
    body:
      'TradeVoice ("the App") is operated by Moser Holdings LLC / Dreki Solutions ("we", "us", "our"). If you have any privacy questions, data access requests, or deletion requests, contact us at dreki.solutions@gmail.com.',
  },
  {
    title: '2. Voice Dictation & Transcript Processing',
    body:
      'TradeVoice requests Android microphone permission (RECORD_AUDIO) only when you press the Voice Mic button to dictate a job note. Speech recognition converts your spoken words into editable text. Your transcript is parsed locally on-device using our deterministic parser. When you are signed in and online, the text transcript (never raw background audio recordings) may be sent over encrypted HTTPS to our Supabase Edge Function (parse-voice-invoice) and AI structuring subprocessor solely to extract customer name, phone, and line items into your invoice draft.',
  },
  {
    title: '3. Local-First Storage & Optional Cloud Sync',
    body:
      'Your shop profile, invoices, custom missed-call templates, and lead-recovery logs are stored locally on your device via AsyncStorage so the App works offline in basements and rural areas. If you optionally create or sign in to a cloud account, those records sync over HTTPS to Supabase Postgres protected by Row-Level Security (auth.uid() = user_id) so only your authenticated account can read or modify your records.',
  },
  {
    title: '4. Google Play Billing & RevenueCat',
    body:
      'TradeVoice Pro subscriptions are processed exclusively through Google Play Billing and managed via RevenueCat. We receive subscription status and entitlement metadata (such as whether your "premium" entitlement is active) tied to an app user identifier. TradeVoice never collects, processes, or stores credit card or bank payment credentials.',
  },
  {
    title: '5. SMS & WhatsApp Launch (No Call Log or SMS Scraping)',
    body:
      'When you tap Text SMS or WhatsApp on an invoice or missed-call template, TradeVoice opens your device’s native SMS or WhatsApp app pre-filled with your message using standard sms: or https://wa.me/ links. TradeVoice does NOT request READ_CALL_LOG, PROCESS_OUTGOING_CALLS, or background SEND_SMS permissions, and never reads your call history, contacts list, or inbox messages.',
  },
  {
    title: '6. Data Retention',
    body:
      'Local data remains on your device until you clear app storage, uninstall TradeVoice, or delete your data inside Settings. Cloud-synced records remain in your Supabase account until you delete individual invoices/templates or permanently delete your account.',
  },
  {
    title: '7. How to Delete Your Account & Data',
    body:
      'You can permanently delete all local and cloud account data at any time using either method:\n• In-App Deletion: Open TradeVoice → Settings → tap "Delete Account & Local Data". This immediately deletes your business profile, invoices, lead templates, lead logs, and authentication record via our delete-account server function and wipes local storage.\n• Email Deletion Request: Email dreki.solutions@gmail.com from your account email with the subject "TradeVoice Account Deletion" and we will purge your cloud account and confirm within 7 business days.',
  },
] as const;

export default function PrivacyPolicyScreen() {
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
        title="PRIVACY POLICY"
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
            <ShieldCheck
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
                com.drekisolutions.tradevoice • {SUPPORT_EMAIL}
              </Text>
            </View>
          </View>

          {PRIVACY_SECTIONS.map((sec) => (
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

          <View style={styles.actionsStack}>
            <IndustrialButton
              label="Open Shop Settings (In-App Deletion)"
              variant="secondary"
              icon={Trash2}
              fullWidth
              uppercase={false}
              onPress={() => router.push('/(tabs)/settings')}
            />
            <IndustrialButton
              label={`Email ${SUPPORT_EMAIL}`}
              variant="dark"
              icon={Mail}
              fullWidth
              uppercase={false}
              onPress={() =>
                void Linking.openURL(
                  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                    'TradeVoice Privacy / Deletion Request'
                  )}`
                )
              }
            />
          </View>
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
  actionsStack: {
    gap: primitives.space.sm,
    marginTop: primitives.space.sm,
  },
});
