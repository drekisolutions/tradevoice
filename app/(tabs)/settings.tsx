import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Building2,
  ChevronRight,
  Cloud,
  ExternalLink,
  FileText,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react-native';

import {
  IndustrialButton,
  PerforatedTicketCard,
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
import { formatInvoiceNumber, remainingFreeInvoices } from '../../lib/invoiceMath';
import { planAfterSignOut } from '../../lib/planResolution';
import {
  checkPremiumEntitlement,
  restorePurchases,
  syncPurchasesUser,
} from '../../lib/purchases';
import {
  invokeDeleteAccount,
  isSupabaseConfigured,
  signInWithEmail,
  signOut,
  signUpWithEmail,
} from '../../lib/supabase';
import { FREE_INVOICE_LIMIT, type TradeCategory } from '../../lib/types';
import { useTradeVoiceStore } from '../../store/useTradeVoiceStore';

const TRADE_CATEGORIES: { id: TradeCategory; label: string }[] = [
  { id: 'plumber', label: 'Plumber' },
  { id: 'electrician', label: 'Electrician' },
  { id: 'hvac', label: 'HVAC' },
  { id: 'handyman', label: 'Handyman' },
  { id: 'mechanic', label: 'Mechanic' },
  { id: 'landscaper', label: 'Landscaper' },
  { id: 'general', label: 'General' },
];

function computeCrestInitials(tradeName: string, ownerName: string): string {
  const source = (tradeName || ownerName || 'WV').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || 'WV';
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme();

  const plan = useTradeVoiceStore((s) => s.plan);
  const userId = useTradeVoiceStore((s) => s.userId);
  const userEmail = useTradeVoiceStore((s) => s.userEmail);
  const invoicesCreatedCount = useTradeVoiceStore((s) => s.invoicesCreatedCount);
  const isSyncing = useTradeVoiceStore((s) => s.isSyncing);
  const lastSyncedAt = useTradeVoiceStore((s) => s.lastSyncedAt);
  const businessProfile = useTradeVoiceStore((s) => s.businessProfile);

  const updateBusinessProfile = useTradeVoiceStore((s) => s.updateBusinessProfile);
  const setPlan = useTradeVoiceStore((s) => s.setPlan);
  const setAuthUser = useTradeVoiceStore((s) => s.setAuthUser);
  const hydrateFromCloud = useTradeVoiceStore((s) => s.hydrateFromCloud);
  const resetAllLocalData = useTradeVoiceStore((s) => s.resetAllLocalData);

  // Business profile local form state
  const [tradeName, setTradeName] = useState(businessProfile.trade_name);
  const [ownerName, setOwnerName] = useState(businessProfile.owner_name);
  const [tradeCategory, setTradeCategory] = useState<TradeCategory>(
    businessProfile.trade_category
  );
  const [phone, setPhone] = useState(businessProfile.phone);
  const [email, setEmail] = useState(businessProfile.email);
  const [taxRateInput, setTaxRateInput] = useState(
    String(businessProfile.tax_rate_percent ?? 0)
  );
  const [invoicePrefix, setInvoicePrefix] = useState(
    businessProfile.invoice_prefix.replace(/-+$/, '') || '2026'
  );
  const [nextInvoiceNumberInput, setNextInvoiceNumberInput] = useState(
    String(businessProfile.next_invoice_number || 1)
  );
  const [paymentLinkUrl, setPaymentLinkUrl] = useState(
    businessProfile.payment_link_url
  );

  // Sync local form if store hydrates from cloud
  useEffect(() => {
    setTradeName(businessProfile.trade_name);
    setOwnerName(businessProfile.owner_name);
    setTradeCategory(businessProfile.trade_category);
    setPhone(businessProfile.phone);
    setEmail(businessProfile.email);
    setTaxRateInput(String(businessProfile.tax_rate_percent ?? 0));
    setInvoicePrefix(businessProfile.invoice_prefix.replace(/-+$/, '') || '2026');
    setNextInvoiceNumberInput(String(businessProfile.next_invoice_number || 1));
    setPaymentLinkUrl(businessProfile.payment_link_url);
  }, [businessProfile]);

  // Billing & Cloud Auth state
  const [restoring, setRestoring] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const supabaseReady = isSupabaseConfigured();
  const isPremium = plan === 'premium';
  const remaining = remainingFreeInvoices(plan, invoicesCreatedCount);

  const parsedNextNumber = Math.max(
    1,
    Math.floor(Number(nextInvoiceNumberInput) || 1)
  );
  const liveInvoicePreview = useMemo(
    () => formatInvoiceNumber(invoicePrefix || '2026', parsedNextNumber),
    [invoicePrefix, parsedNextNumber]
  );
  const crestInitials = useMemo(
    () => computeCrestInitials(tradeName, ownerName),
    [tradeName, ownerName]
  );

  const handleSaveProfile = () => {
    const rawTax = Number(taxRateInput);
    const safeTax = Number.isFinite(rawTax)
      ? Math.max(0, Math.min(25, Math.round(rawTax * 100) / 100))
      : 0;
    const cleanPrefix = invoicePrefix.trim().replace(/-+$/, '') || '2026';
    const nextNum = Math.max(1, Math.floor(Number(nextInvoiceNumberInput) || 1));

    updateBusinessProfile({
      trade_name: tradeName.trim(),
      owner_name: ownerName.trim(),
      trade_category: tradeCategory,
      phone: phone.trim(),
      email: email.trim(),
      tax_rate_percent: safeTax,
      invoice_prefix: cleanPrefix,
      next_invoice_number: nextNum,
      payment_link_url: paymentLinkUrl.trim(),
    });

    setTaxRateInput(String(safeTax));
    setInvoicePrefix(cleanPrefix);
    setNextInvoiceNumberInput(String(nextNum));

    triggerHaptic('success');
    showAlert(
      'Shop Profile Saved',
      `Updated ${tradeName.trim() || 'your shop'} — next invoice will be ${formatInvoiceNumber(cleanPrefix, nextNum)}.`
    );
  };

  const handleRestorePurchases = async () => {
    setRestoring(true);
    triggerHaptic('light');
    try {
      const res = await restorePurchases();
      if (res.isPremium) {
        setPlan('premium');
        triggerHaptic('success');
        showAlert(
          'Pro Subscription Restored',
          'Your WorkVoice Pro entitlement is now active on this device.'
        );
      } else if (res.ok) {
        showAlert(
          'No Active Subscription',
          'No active WorkVoice Pro subscription was found for this Google Play account.'
        );
      } else {
        showAlert(
          'Restore Unavailable',
          res.error || 'Unable to restore Google Play purchases right now.'
        );
      }
    } finally {
      setRestoring(false);
    }
  };

  const handleManageSubscriptions = async () => {
    triggerHaptic('light');
    const url = 'https://play.google.com/store/account/subscriptions';
    try {
      await Linking.openURL(url);
    } catch {
      showAlert(
        'Manage Subscription',
        'Open the Google Play Store app → Profile → Payments & subscriptions → Subscriptions.'
      );
    }
  };

  const handleAuthSubmit = async () => {
    if (!authEmail.trim() || authPassword.length < 6) {
      triggerHaptic('error');
      showAlert(
        'Check Credentials',
        'Enter a valid email address and a password with at least 6 characters.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      const result =
        authMode === 'signin'
          ? await signInWithEmail(authEmail, authPassword)
          : await signUpWithEmail(authEmail, authPassword);

      if (result.error) {
        triggerHaptic('error');
        showAlert(
          authMode === 'signin' ? 'Sign In Failed' : 'Sign Up Failed',
          result.error
        );
        return;
      }

      if (result.user && result.session) {
        setAuthUser(result.user.id, result.user.email ?? authEmail.trim());
        const hasPro = await syncPurchasesUser(result.user.id);
        const synced = await hydrateFromCloud(result.user.id, {
          hasActiveRevenueCat: hasPro,
        });
        if (!synced && hasPro) {
          setPlan('premium');
        }
        setAuthPassword('');
        triggerHaptic('success');
        showAlert(
          'Cloud Sync Connected',
          `Signed in as ${result.user.email ?? authEmail.trim()} and synced your shop records.`
        );
      } else if (result.user) {
        triggerHaptic('success');
        showAlert(
          'Confirm Your Email',
          'Check your inbox to confirm your email address, then sign in to sync.'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!userId) return;
    triggerHaptic('light');
    const hasPro = await checkPremiumEntitlement();
    const ok = await hydrateFromCloud(userId, { hasActiveRevenueCat: hasPro });
    if (ok) {
      triggerHaptic('success');
      showAlert('Sync Complete', 'Your invoices, templates, and shop profile are up to date.');
    } else {
      triggerHaptic('error');
      showAlert('Sync Offline', 'Could not reach cloud sync right now. Local data is safe.');
    }
  };

  const handleSignOut = async () => {
    const confirmed = await confirmAction(
      'Sign Out',
      'Invoices stay on this phone. A tester grant turns off until you sign back in. An active Google Play subscription stays Pro.',
      'Sign Out'
    );
    if (!confirmed) return;

    await signOut();
    const stillPro = await syncPurchasesUser(undefined).catch(() => false);
    setAuthUser(null, null);
    setPlan(planAfterSignOut(stillPro));
    triggerHaptic('light');
  };

  const handleDeleteAccountAndData = async () => {
    const confirmed = await confirmAction(
      'Delete Account & Local Data',
      userId
        ? 'This permanently deletes your cloud account, all synced invoices, lead history, and clears all local data on this device. This cannot be undone.'
        : 'This permanently clears all local invoices, lead history, and shop settings from this device. This cannot be undone.',
      'Delete Everything',
      true
    );
    if (!confirmed) return;

    setDeletingAccount(true);
    try {
      if (userId) {
        const res = await invokeDeleteAccount();
        if (!res.ok) {
          triggerHaptic('error');
          showAlert(
            'Account Deletion Failed',
            res.error || 'Could not delete your cloud account right now. Please try again.'
          );
          return;
        }
      }

      resetAllLocalData();
      await syncPurchasesUser(undefined).catch(() => false);
      triggerHaptic('success');
      showAlert(
        'Data Deleted',
        'Your WorkVoice account and local data have been permanently deleted.'
      );
      router.replace('/onboarding');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.bgCanvas }]}>
      <ScreenHeader
        title="SHOP SETTINGS"
        subtitle="Ticket identity, billing & cloud sync"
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
            {/* 1. BUSINESS PROFILE FORM */}
            <PerforatedTicketCard
              surface="adaptive"
              perforationEdge="bottom"
              ticketNumber={liveInvoicePreview}
              shopName={tradeName.trim() || 'YOUR SHOP PROFILE'}
              headerRight={
                <View
                  style={[
                    styles.crestStamp,
                    {
                      backgroundColor: primitives.colors.cabCharcoal,
                      borderColor: primitives.colors.safetySignalOrange,
                    },
                  ]}
                  accessibilityLabel={`Shop monogram ${crestInitials}`}
                >
                  <Text
                    style={[
                      styles.crestText,
                      { fontFamily: theme.fonts.displayExtraBold },
                    ]}
                  >
                    {crestInitials}
                  </Text>
                </View>
              }
            >
              <View style={styles.formStack}>
                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Trade / Business Name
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
                    <Building2
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={tradeName}
                      onChangeText={setTradeName}
                      placeholder="e.g. Miller Plumbing & Drain"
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
                </View>

                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Owner / Technician Name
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
                    <TextInput
                      value={ownerName}
                      onChangeText={setOwnerName}
                      placeholder="e.g. Dave Miller"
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
                </View>

                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Trade Category
                  </Text>
                  <View style={styles.chipRow}>
                    {TRADE_CATEGORIES.map((cat) => {
                      const active = tradeCategory === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => {
                            triggerHaptic('light');
                            setTradeCategory(cat.id);
                          }}
                          android_ripple={{ color: theme.colors.ripple, borderless: false }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.tradeChip,
                            {
                              backgroundColor: active
                                ? primitives.colors.safetySignalOrange
                                : theme.colors.bgSurface,
                              borderColor: active
                                ? primitives.colors.safetyOrangeDeep
                                : theme.colors.borderStrong,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tradeChipText,
                              {
                                color: active
                                  ? primitives.colors.pureWhite
                                  : theme.colors.textPrimary,
                                fontFamily: theme.fonts.sansBold,
                              },
                            ]}
                          >
                            {cat.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Shop Phone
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
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="(555) 234-5678"
                      placeholderTextColor={theme.components.input.placeholder}
                      keyboardType="phone-pad"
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

                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Shop Email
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
                    <Mail
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="dave@millerplumbing.com"
                      placeholderTextColor={theme.components.input.placeholder}
                      keyboardType="email-address"
                      autoCapitalize="none"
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

                <View style={styles.splitRow}>
                  <View style={styles.splitHalf}>
                    <Text
                      style={[
                        theme.typography.label,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Tax Rate (%)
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
                      <TextInput
                        value={taxRateInput}
                        onChangeText={setTaxRateInput}
                        placeholder="0"
                        placeholderTextColor={theme.components.input.placeholder}
                        keyboardType="decimal-pad"
                        style={[
                          styles.textInput,
                          {
                            color: theme.components.input.text,
                            fontFamily: theme.fonts.monoBold,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.splitHalf}>
                    <Text
                      style={[
                        theme.typography.label,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Invoice Prefix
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
                      <TextInput
                        value={invoicePrefix}
                        onChangeText={setInvoicePrefix}
                        placeholder="2026"
                        placeholderTextColor={theme.components.input.placeholder}
                        style={[
                          styles.textInput,
                          {
                            color: theme.components.input.text,
                            fontFamily: theme.fonts.monoBold,
                          },
                        ]}
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.splitRow}>
                  <View style={styles.splitHalf}>
                    <Text
                      style={[
                        theme.typography.label,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Next Number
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
                      <TextInput
                        value={nextInvoiceNumberInput}
                        onChangeText={setNextInvoiceNumberInput}
                        placeholder="1"
                        placeholderTextColor={theme.components.input.placeholder}
                        keyboardType="number-pad"
                        style={[
                          styles.textInput,
                          {
                            color: theme.components.input.text,
                            fontFamily: theme.fonts.monoBold,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.splitHalf}>
                    <Text
                      style={[
                        theme.typography.label,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Live Preview
                    </Text>
                    <View
                      style={[
                        styles.previewBadgeBox,
                        {
                          backgroundColor: primitives.colors.cabCharcoal,
                          borderColor: primitives.colors.brushedSteel,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.previewBadgeText,
                          { fontFamily: theme.fonts.monoBold },
                        ]}
                      >
                        {liveInvoicePreview}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Client Payment Link URL (Printed on PDFs)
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
                    <ExternalLink
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={paymentLinkUrl}
                      onChangeText={setPaymentLinkUrl}
                      placeholder="https://venmo.com/u/yourshop or Square link"
                      placeholderTextColor={theme.components.input.placeholder}
                      keyboardType="url"
                      autoCapitalize="none"
                      autoCorrect={false}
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

                <IndustrialButton
                  label="Save Shop Profile"
                  variant="primary"
                  icon={Save}
                  fullWidth
                  onPress={handleSaveProfile}
                />
              </View>
            </PerforatedTicketCard>

            {/* 2. PLAN & BILLING CARD */}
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
                  <ShieldCheck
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
                    PLAN & BILLING
                  </Text>
                </View>
              </View>

              <QuotaFuelGauge
                plan={plan}
                invoicesCreatedCount={invoicesCreatedCount}
                onPress={() => router.push('/upgrade')}
              />

              <View style={styles.planMetaBox}>
                <Text
                  style={[
                    theme.typography.cardTitle,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  {isPremium ? 'WorkVoice Pro' : 'Free — 2 Invoices'}
                </Text>
                <Text
                  style={[
                    theme.typography.body,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {isPremium
                    ? 'Unlimited Voice-to-PDF invoices, payment reminders, custom lead templates, and cloud sync.'
                    : `${remaining} of ${FREE_INVOICE_LIMIT} free invoices remaining. Upgrade anytime via Google Play.`}
                </Text>
              </View>

              <View style={styles.buttonStack}>
                {isPremium ? (
                  <IndustrialButton
                    label="Manage in Google Play"
                    variant="dark"
                    icon={ExternalLink}
                    fullWidth
                    onPress={handleManageSubscriptions}
                  />
                ) : (
                  <IndustrialButton
                    label="Upgrade to Pro"
                    variant="primary"
                    icon={Zap}
                    fullWidth
                    onPress={() => router.push('/upgrade')}
                  />
                )}

                <IndustrialButton
                  label="Restore Purchases"
                  variant="secondary"
                  icon={RefreshCw}
                  loading={restoring}
                  fullWidth
                  uppercase={false}
                  onPress={handleRestorePurchases}
                />
              </View>
            </View>

            {/* 3. CLOUD BACKUP & SYNC (SUPABASE AUTH) */}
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
                  <Cloud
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
                    CLOUD BACKUP & SYNC
                  </Text>
                </View>
              </View>

              {!supabaseReady ? (
                <View
                  style={[
                    styles.infoBanner,
                    {
                      backgroundColor: theme.colors.bgCanvas,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Cloud sync is not configured in this build. All invoices, templates, and shop settings are safely stored locally on this device.
                  </Text>
                </View>
              ) : userId ? (
                <View style={styles.buttonStack}>
                  <View
                    style={[
                      styles.infoBanner,
                      {
                        backgroundColor: theme.colors.bgCanvas,
                        borderColor: theme.colors.borderDefault,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.label,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      SIGNED IN ACCOUNT
                    </Text>
                    <Text
                      style={[
                        theme.typography.cardTitle,
                        { color: theme.colors.textPrimary },
                      ]}
                    >
                      {userEmail || userId}
                    </Text>
                    <Text
                      style={[
                        theme.typography.monoBadge,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {lastSyncedAt
                        ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}`
                        : 'Connected to encrypted Supabase backup'}
                    </Text>
                  </View>

                  <IndustrialButton
                    label="Sync Now"
                    variant="primary"
                    icon={RefreshCw}
                    loading={isSyncing}
                    fullWidth
                    onPress={handleSyncNow}
                  />

                  <IndustrialButton
                    label="Sign Out"
                    variant="secondary"
                    icon={LogOut}
                    fullWidth
                    uppercase={false}
                    onPress={handleSignOut}
                  />
                </View>
              ) : (
                <View style={styles.formStack}>
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Tester Pro is granted to this account. Create it with the email on the tester list, then sign in on this phone. Until you do, a grant cannot reach this device.
                  </Text>
                  <View style={styles.authToggleRow}>
                    {(['signin', 'signup'] as const).map((mode) => {
                      const active = authMode === mode;
                      return (
                        <Pressable
                          key={mode}
                          onPress={() => {
                            triggerHaptic('light');
                            setAuthMode(mode);
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.authTab,
                            {
                              backgroundColor: active
                                ? primitives.colors.cabCharcoal
                                : theme.colors.bgCanvas,
                              borderColor: active
                                ? primitives.colors.cabCharcoal
                                : theme.colors.borderStrong,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.authTabText,
                              {
                                color: active
                                  ? primitives.colors.chalkWhite
                                  : theme.colors.textPrimary,
                                fontFamily: theme.fonts.sansBold,
                              },
                            ]}
                          >
                            {mode === 'signin' ? 'Sign In' : 'Create Account'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: theme.components.input.bg,
                        borderColor: theme.components.input.border,
                      },
                    ]}
                  >
                    <Mail
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={authEmail}
                      onChangeText={setAuthEmail}
                      placeholder="Email address"
                      placeholderTextColor={theme.components.input.placeholder}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[
                        styles.textInput,
                        {
                          color: theme.components.input.text,
                          fontFamily: theme.fonts.sansMedium,
                        },
                      ]}
                    />
                  </View>

                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: theme.components.input.bg,
                        borderColor: theme.components.input.border,
                      },
                    ]}
                  >
                    <KeyRound
                      size={iconSizes.sm}
                      color={theme.colors.textMuted}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <TextInput
                      value={authPassword}
                      onChangeText={setAuthPassword}
                      placeholder="Password (6+ characters)"
                      placeholderTextColor={theme.components.input.placeholder}
                      secureTextEntry
                      autoCapitalize="none"
                      style={[
                        styles.textInput,
                        {
                          color: theme.components.input.text,
                          fontFamily: theme.fonts.sansMedium,
                        },
                      ]}
                    />
                  </View>

                  <IndustrialButton
                    label={authMode === 'signin' ? 'Sign In & Sync' : 'Create Cloud Account'}
                    variant="dark"
                    icon={Cloud}
                    loading={authBusy}
                    fullWidth
                    uppercase={false}
                    onPress={handleAuthSubmit}
                  />
                </View>
              )}
            </View>

            {/* 4. LEGAL & DANGER ZONE */}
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
              <Text
                style={[
                  theme.typography.sectionTitle,
                  { color: theme.colors.textPrimary },
                ]}
              >
                LEGAL & ACCOUNT DATA
              </Text>

              <View style={styles.legalList}>
                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    router.push('/privacy');
                  }}
                  android_ripple={{ color: theme.colors.ripple, borderless: false }}
                  accessibilityRole="button"
                  accessibilityLabel="View Privacy Policy"
                  style={({ pressed }) => [
                    styles.legalRow,
                    {
                      backgroundColor: pressed
                        ? theme.colors.bgSurfaceElevated
                        : theme.colors.bgCanvas,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <View style={styles.legalRowLeft}>
                    <FileText
                      size={iconSizes.sm}
                      color={theme.colors.textPrimary}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        theme.typography.bodyLarge,
                        { color: theme.colors.textPrimary },
                      ]}
                    >
                      Privacy Policy
                    </Text>
                  </View>
                  <ChevronRight
                    size={iconSizes.sm}
                    color={theme.colors.textMuted}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    router.push('/terms');
                  }}
                  android_ripple={{ color: theme.colors.ripple, borderless: false }}
                  accessibilityRole="button"
                  accessibilityLabel="View Terms of Service"
                  style={({ pressed }) => [
                    styles.legalRow,
                    {
                      backgroundColor: pressed
                        ? theme.colors.bgSurfaceElevated
                        : theme.colors.bgCanvas,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <View style={styles.legalRowLeft}>
                    <Scale
                      size={iconSizes.sm}
                      color={theme.colors.textPrimary}
                      strokeWidth={iconSizes.strokeWidth}
                    />
                    <Text
                      style={[
                        theme.typography.bodyLarge,
                        { color: theme.colors.textPrimary },
                      ]}
                    >
                      Terms of Service
                    </Text>
                  </View>
                  <ChevronRight
                    size={iconSizes.sm}
                    color={theme.colors.textMuted}
                    strokeWidth={iconSizes.strokeWidth}
                  />
                </Pressable>
              </View>

              <View
                style={[
                  styles.dangerDivider,
                  { borderTopColor: theme.colors.borderSubtle },
                ]}
              >
                <IndustrialButton
                  label="Delete Account & Local Data"
                  variant="danger"
                  icon={Trash2}
                  loading={deletingAccount}
                  fullWidth
                  uppercase={false}
                  onPress={handleDeleteAccountAndData}
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  crestStamp: {
    width: 48,
    height: 48,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.heavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestText: {
    color: primitives.colors.chalkWhite,
    fontSize: 20,
    letterSpacing: 1,
  },
  formStack: {
    gap: primitives.space.md,
  },
  fieldGroup: {
    gap: 6,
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.space.sm,
  },
  tradeChip: {
    minHeight: hitTargets.minCompact,
    paddingHorizontal: primitives.space.md,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tradeChipText: {
    fontSize: 14,
  },
  splitRow: {
    flexDirection: 'row',
    gap: primitives.space.md,
  },
  splitHalf: {
    flex: 1,
    gap: 6,
  },
  previewBadgeBox: {
    minHeight: hitTargets.primaryButton,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: primitives.space.md,
  },
  previewBadgeText: {
    color: primitives.colors.highVisOrange,
    fontSize: 16,
    letterSpacing: 0.6,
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
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.sm,
  },
  planMetaBox: {
    gap: 4,
  },
  buttonStack: {
    gap: primitives.space.sm,
  },
  infoBanner: {
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.md,
    gap: 4,
  },
  authToggleRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  authTab: {
    flex: 1,
    minHeight: hitTargets.minCompact,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTabText: {
    fontSize: 14,
  },
  legalList: {
    gap: primitives.space.sm,
  },
  legalRow: {
    minHeight: hitTargets.primaryButton,
    borderRadius: primitives.radii.sm,
    borderWidth: primitives.borderWidth.structural,
    paddingHorizontal: primitives.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legalRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.space.md,
  },
  dangerDivider: {
    paddingTop: primitives.space.md,
    borderTopWidth: primitives.borderWidth.hairline,
  },
});
