import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BellRing,
  Check,
  Cloud,
  Cpu,
  MessageSquare,
  Mic,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import type { PurchasesPackage } from 'react-native-purchases';

import {
  BrandMark,
  IndustrialButton,
  QuotaFuelGauge,
  triggerHaptic,
  useTradeTheme,
} from '../components';
import {
  hitTargets,
  iconSizes,
  layout,
  primitives,
} from '../constants/theme';
import { showAlert } from '../lib/confirm';
import {
  getActiveOfferings,
  purchasePlan,
  restorePurchases,
} from '../lib/purchases';
import { FREE_INVOICE_LIMIT } from '../lib/types';
import { useTradeVoiceStore } from '../store/useTradeVoiceStore';
import { formatUsd, PRICE_ANNUAL_USD, PRICE_MONTHLY_USD } from '../lib/pricing';

const PRO_FEATURES = [
  {
    Icon: Mic,
    title: 'Unlimited Voice-to-PDF invoices',
    detail: 'Speak jobs from the truck cab and export clean shop-ticket PDFs anytime.',
  },
  {
    Icon: Cpu,
    title: 'Unlimited AI cloud voice parsing + offline basement fallback',
    detail: 'Structured cloud line-item parsing with automatic zero-signal regex fallback.',
  },
  {
    Icon: BellRing,
    title: '1-Tap Payment Reminder SMS & WhatsApp',
    detail: 'Nudge unpaid and overdue jobs directly from the Invoices ledger.',
  },
  {
    Icon: MessageSquare,
    title: 'Custom Missed-Call templates & Lead-Save History',
    detail: 'Build custom reply scripts and track callbacks from Sent to Booked.',
  },
  {
    Icon: Cloud,
    title: 'Encrypted Supabase cloud backup & multi-device restore',
    detail: 'Keep invoices, client totals, and shop defaults synced across devices.',
  },
] as const;

export default function UpgradeScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme('dark');

  const plan = useTradeVoiceStore((s) => s.plan);
  const invoicesCreatedCount = useTradeVoiceStore((s) => s.invoicesCreatedCount);
  const setPlan = useTradeVoiceStore((s) => s.setPlan);

  const [selectedTerm, setSelectedTerm] = useState<'annual' | 'monthly'>('annual');
  const [annualPkg, setAnnualPkg] = useState<PurchasesPackage | null>(null);
  const [monthlyPkg, setMonthlyPkg] = useState<PurchasesPackage | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let mounted = true;
    getActiveOfferings()
      .then((offerings) => {
        if (!mounted) return;
        setAnnualPkg(offerings.annual);
        setMonthlyPkg(offerings.monthly);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const isAtQuota = plan !== 'premium' && invoicesCreatedCount >= FREE_INVOICE_LIMIT;
  const isAlreadyPro = plan === 'premium';

  // Prices render only inside the Android plan cards below. The store price wins;
  // the configured fallback (lib/pricing, set per build) covers offerings that
  // are still loading. Web (incl. iPhone Safari) never shows a price.
  const storeBillingAvailable = Platform.OS === 'android';
  const annualPriceDisplay =
    annualPkg?.product?.priceString ?? formatUsd(PRICE_ANNUAL_USD, true);
  const monthlyPriceDisplay =
    monthlyPkg?.product?.priceString ?? formatUsd(PRICE_MONTHLY_USD);

  const handleClose = () => {
    triggerHaptic('light');
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const handlePurchase = async () => {
    if (isAlreadyPro) {
      handleClose();
      return;
    }

    setPurchasing(true);
    triggerHaptic('medium');
    try {
      const result = await purchasePlan(selectedTerm);
      if (result.isPremium) {
        setPlan('premium');
        triggerHaptic('success');
        showAlert(
          'WorkVoice Pro Active',
          'Unlimited Voice-to-PDF invoices, payment reminders, custom lead templates, and cloud backup are now unlocked.'
        );
        handleClose();
      } else if (result.cancelled) {
        // User backed out of Google Play sheet; keep screen clean.
      } else {
        triggerHaptic('error');
        showAlert(
          'Purchase Not Completed',
          result.error || 'Unable to complete your Google Play subscription.'
        );
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    triggerHaptic('light');
    try {
      const result = await restorePurchases();
      if (result.isPremium) {
        setPlan('premium');
        triggerHaptic('success');
        showAlert(
          'Pro Subscription Restored',
          'Your WorkVoice Pro access is active on this device.'
        );
        handleClose();
      } else if (result.ok) {
        showAlert(
          'No Active Subscription',
          'No active WorkVoice Pro subscription was found for this Google Play account.'
        );
      } else {
        showAlert(
          'Restore Unavailable',
          result.error || 'Unable to restore purchases right now.'
        );
      }
    } finally {
      setRestoring(false);
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: primitives.colors.forgedCarbon },
      ]}
    >
      {isFocused ? <StatusBar style="light" /> : null}
      {/* Top Cab Header */}
      <View
        style={[
          styles.headerBar,
          {
            paddingTop: insets.top + primitives.space.md,
            backgroundColor: primitives.colors.cabCharcoal,
            borderBottomColor: primitives.colors.brushedSteel,
          },
        ]}
      >
        <BrandMark size={36} variant="bare" showWordmark themeMode="dark" />
        <Pressable
          onPress={handleClose}
          hitSlop={hitTargets.defaultHitSlop}
          android_ripple={{ color: 'rgba(255,255,255,0.16)', borderless: true }}
          accessibilityRole="button"
          accessibilityLabel="Close paywall"
          style={styles.closeBtn}
        >
          <X
            size={iconSizes.md}
            color={primitives.colors.chalkWhite}
            strokeWidth={iconSizes.strokeWidth}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
      >
        <View style={styles.innerContainer}>
          {/* Hero Block */}
          <View
            style={[
              styles.heroBox,
              {
                backgroundColor: primitives.colors.cabCharcoal,
                borderColor: primitives.colors.brushedSteel,
              },
            ]}
          >
            <QuotaFuelGauge
              plan={plan}
              invoicesCreatedCount={invoicesCreatedCount}
              themeMode="dark"
            />

            <Text
              style={[
                styles.heroHeadline,
                { fontFamily: theme.fonts.displayExtraBold },
              ]}
            >
              {isAtQuota
                ? '2 FREE INVOICES USED — UNLOCK UNLIMITED'
                : 'WORKVOICE PRO — BUILT FOR THE TRUCK CAB'}
            </Text>

            <Text
              style={[
                styles.heroSubtitle,
                { fontFamily: theme.fonts.sansRegular },
              ]}
            >
              {isAtQuota
                ? storeBillingAvailable
                  ? 'You have used your 2 free tickets. Start a 3-day free trial to keep dictating invoices and recovering missed calls.'
                  : 'You have used your 2 free tickets. WorkVoice Pro plans are available in the Android app through Google Play.'
                : storeBillingAvailable
                  ? 'One flat Google Play plan for solo owner-operators. Zero per-seat fees, zero dispatch bloat.'
                  : 'WorkVoice Pro plans are available in the Android app through Google Play. Plans for iPhone and the web are not available yet.'}
            </Text>
          </View>

          {/* 1:1 Verified Pro Feature Checklist */}
          <View
            style={[
              styles.checklistCard,
              {
                backgroundColor: primitives.colors.gunmetalCard,
                borderColor: primitives.colors.brushedSteel,
              },
            ]}
          >
            <Text
              style={[
                theme.typography.label,
                { color: primitives.colors.highVisOrange, marginBottom: 4 },
              ]}
            >
              INCLUDED WITH PRO
            </Text>

            {PRO_FEATURES.map(({ Icon, title, detail }) => (
              <View key={title} style={styles.featureRow}>
                <View style={styles.featureIconBox}>
                  <Icon
                    size={iconSizes.sm}
                    color={primitives.colors.highVisOrange}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text
                    style={[
                      styles.featureTitle,
                      { fontFamily: theme.fonts.sansBold },
                    ]}
                  >
                    {title}
                  </Text>
                  <Text
                    style={[
                      styles.featureDetail,
                      { fontFamily: theme.fonts.sansRegular },
                    ]}
                  >
                    {detail}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Selectable Plan Cards (Android store only) */}
          {storeBillingAvailable ? (
          <>
          <View style={styles.plansStack}>
            {/* Annual Plan */}
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setSelectedTerm('annual');
              }}
              android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: false }}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedTerm === 'annual' }}
              accessibilityLabel={`Annual plan ${annualPriceDisplay} per year with 3-day free trial`}
              style={[
                styles.planCard,
                {
                  backgroundColor:
                    selectedTerm === 'annual'
                      ? primitives.colors.orangeWashDark
                      : primitives.colors.gunmetalCard,
                  borderColor:
                    selectedTerm === 'annual'
                      ? primitives.colors.safetySignalOrange
                      : primitives.colors.brushedSteel,
                  borderWidth: selectedTerm === 'annual' ? 2 : 1.5,
                },
              ]}
            >
              <View style={styles.planTopRow}>
                <View style={styles.badgeTag}>
                  <Text
                    style={[
                      styles.badgeTagText,
                      { fontFamily: theme.fonts.monoBold },
                    ]}
                  >
                    BEST VALUE
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioCircle,
                    {
                      borderColor:
                        selectedTerm === 'annual'
                          ? primitives.colors.highVisOrange
                          : primitives.colors.weatheredZinc,
                      backgroundColor:
                        selectedTerm === 'annual'
                          ? primitives.colors.safetySignalOrange
                          : 'transparent',
                    },
                  ]}
                >
                  {selectedTerm === 'annual' && (
                    <Check
                      size={14}
                      color={primitives.colors.pureWhite}
                      strokeWidth={3}
                    />
                  )}
                </View>
              </View>

              <View style={styles.planPriceRow}>
                <Text
                  style={[
                    styles.planTitle,
                    { fontFamily: theme.fonts.displayBold },
                  ]}
                >
                  ANNUAL PRO
                </Text>
                <Text
                  style={[
                    styles.planPriceMono,
                    { fontFamily: theme.fonts.monoBold },
                  ]}
                >
                  {annualPriceDisplay} / yr
                </Text>
              </View>

              <Text
                style={[
                  styles.planMetaText,
                  { fontFamily: theme.fonts.sansMedium },
                ]}
              >
                Includes 3-Day Free Trial
              </Text>
            </Pressable>

            {/* Monthly Plan */}
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setSelectedTerm('monthly');
              }}
              android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: false }}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedTerm === 'monthly' }}
              accessibilityLabel={`Monthly plan ${monthlyPriceDisplay} per month`}
              style={[
                styles.planCard,
                {
                  backgroundColor:
                    selectedTerm === 'monthly'
                      ? primitives.colors.orangeWashDark
                      : primitives.colors.gunmetalCard,
                  borderColor:
                    selectedTerm === 'monthly'
                      ? primitives.colors.safetySignalOrange
                      : primitives.colors.brushedSteel,
                  borderWidth: selectedTerm === 'monthly' ? 2 : 1.5,
                },
              ]}
            >
              <View style={styles.planTopRow}>
                <Text
                  style={[
                    styles.planTitle,
                    { fontFamily: theme.fonts.displayBold },
                  ]}
                >
                  MONTHLY PRO
                </Text>
                <View style={styles.monthlyRight}>
                  <Text
                    style={[
                      styles.planPriceMono,
                      { fontFamily: theme.fonts.monoBold },
                    ]}
                  >
                    {monthlyPriceDisplay} / mo
                  </Text>
                  <View
                    style={[
                      styles.radioCircle,
                      {
                        borderColor:
                          selectedTerm === 'monthly'
                            ? primitives.colors.highVisOrange
                            : primitives.colors.weatheredZinc,
                        backgroundColor:
                          selectedTerm === 'monthly'
                            ? primitives.colors.safetySignalOrange
                            : 'transparent',
                      },
                    ]}
                  >
                    {selectedTerm === 'monthly' && (
                      <Check
                        size={14}
                        color={primitives.colors.pureWhite}
                        strokeWidth={3}
                      />
                    )}
                  </View>
                </View>
              </View>

              <Text
                style={[
                  styles.planMetaText,
                  { fontFamily: theme.fonts.sansMedium },
                ]}
              >
                Flexible month-to-month billing • Cancel anytime in Google Play
              </Text>
            </Pressable>
          </View>

          {/* Primary CTA & Restore */}
          <View style={styles.actionsStack}>
            <IndustrialButton
              label={
                isAlreadyPro
                  ? 'WorkVoice Pro Active'
                  : selectedTerm === 'annual'
                    ? 'Start 3-Day Free Trial'
                    : 'Continue with Monthly'
              }
              variant="primary"
              icon={ShieldCheck}
              loading={purchasing}
              fullWidth
              themeMode="dark"
              onPress={handlePurchase}
            />

            <IndustrialButton
              label="Restore Purchases"
              variant="secondary"
              icon={RefreshCw}
              loading={restoring}
              fullWidth
              uppercase={false}
              themeMode="dark"
              onPress={handleRestore}
            />
          </View>
          </>
          ) : null}

          {/* Google Play Auto-Renewal Disclosure & Legal Links */}
          <View style={styles.disclosureBox}>
            {storeBillingAvailable ? (
            <Text
              style={[
                styles.disclosureText,
                { fontFamily: theme.fonts.sansRegular },
              ]}
            >
              Payment will be charged to your Google Play account at confirmation of purchase (or after the 3-day free trial for Annual Pro). Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period in Google Play Subscriptions.
            </Text>
            ) : null}

            <View style={styles.legalLinksRow}>
              <Pressable
                onPress={() => router.push('/privacy')}
                hitSlop={hitTargets.defaultHitSlop}
                accessibilityRole="link"
                style={styles.legalLinkBtn}
              >
                <Text
                  style={[
                    styles.legalLinkText,
                    { fontFamily: theme.fonts.sansSemiBold },
                  ]}
                >
                  Privacy Policy
                </Text>
              </Pressable>
              <Text style={styles.legalDot}>•</Text>
              <Pressable
                onPress={() => router.push('/terms')}
                hitSlop={hitTargets.defaultHitSlop}
                accessibilityRole="link"
                style={styles.legalLinkBtn}
              >
                <Text
                  style={[
                    styles.legalLinkText,
                    { fontFamily: theme.fonts.sansSemiBold },
                  ]}
                >
                  Terms of Service
                </Text>
              </Pressable>
            </View>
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
  headerBar: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: primitives.space.md,
    borderBottomWidth: primitives.borderWidth.structural,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: hitTargets.minCompact,
    height: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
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
  heroBox: {
    borderRadius: primitives.radii.lg,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.md,
  },
  heroHeadline: {
    color: primitives.colors.chalkWhite,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: primitives.colors.brushedZinc,
    fontSize: 15,
    lineHeight: 22,
  },
  checklistCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    gap: primitives.space.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.space.md,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: primitives.radii.sm,
    backgroundColor: primitives.colors.orangeWashDark,
    borderWidth: 1,
    borderColor: primitives.colors.orangeBorderDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTextWrap: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    color: primitives.colors.chalkWhite,
    fontSize: 15,
    lineHeight: 20,
  },
  featureDetail: {
    color: primitives.colors.brushedZinc,
    fontSize: 13,
    lineHeight: 19,
  },
  plansStack: {
    gap: primitives.space.md,
  },
  planCard: {
    borderRadius: primitives.radii.md,
    padding: primitives.space.lg,
    gap: primitives.space.xs + 2,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
  },
  badgeTag: {
    backgroundColor: primitives.colors.safetySignalOrange,
    paddingHorizontal: primitives.space.sm,
    paddingVertical: 3,
    borderRadius: primitives.radii.xs,
  },
  badgeTagText: {
    color: primitives.colors.pureWhite,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: primitives.space.sm,
    marginTop: 2,
  },
  monthlyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
  },
  planTitle: {
    color: primitives.colors.chalkWhite,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.4,
  },
  planPriceMono: {
    color: primitives.colors.chalkWhite,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  planMetaText: {
    color: primitives.colors.galvanizedSteel,
    fontSize: 13,
    lineHeight: 18,
  },
  actionsStack: {
    gap: primitives.space.sm,
  },
  disclosureBox: {
    gap: primitives.space.sm,
    paddingTop: primitives.space.xs,
  },
  disclosureText: {
    color: primitives.colors.brushedZinc,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.space.md,
  },
  legalLinkBtn: {
    minHeight: hitTargets.minCompact,
    justifyContent: 'center',
    paddingHorizontal: primitives.space.sm,
  },
  legalLinkText: {
    color: primitives.colors.signalOrangeLight,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  legalDot: {
    color: primitives.colors.weatheredZinc,
    fontSize: 14,
  },
});
