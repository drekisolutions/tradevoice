import React, { useState } from 'react';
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
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Mic,
  PhoneMissed,
  Send,
  Zap,
} from 'lucide-react-native';

import {
  BrandMark,
  IndustrialButton,
  QuotaFuelGauge,
  triggerHaptic,
  useTradeTheme,
} from '../components';
import { showAlert } from '../lib/confirm';
import { syncPurchasesUser } from '../lib/purchases';
import {
  isSupabaseConfigured,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/supabase';
import {
  hitTargets,
  iconSizes,
  layout,
  primitives,
  shadows,
} from '../constants/theme';
import { FREE_INVOICE_LIMIT, type TradeCategory } from '../lib/types';
import { useTradeVoiceStore } from '../store/useTradeVoiceStore';

const TRADE_OPTIONS: { id: TradeCategory; label: string }[] = [
  { id: 'plumber', label: 'Plumber' },
  { id: 'electrician', label: 'Electrician' },
  { id: 'hvac', label: 'HVAC' },
  { id: 'handyman', label: 'Handyman' },
  { id: 'mechanic', label: 'Mechanic' },
  { id: 'landscaper', label: 'Landscaper' },
  { id: 'general', label: 'General' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const theme = useTradeTheme();

  const businessProfile = useTradeVoiceStore((s) => s.businessProfile);
  const invoicesCreatedCount = useTradeVoiceStore((s) => s.invoicesCreatedCount);
  const updateBusinessProfile = useTradeVoiceStore((s) => s.updateBusinessProfile);
  const completeOnboarding = useTradeVoiceStore((s) => s.completeOnboarding);
  const setAuthUser = useTradeVoiceStore((s) => s.setAuthUser);
  const setPlan = useTradeVoiceStore((s) => s.setPlan);
  const hydrateFromCloud = useTradeVoiceStore((s) => s.hydrateFromCloud);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const supabaseReady = isSupabaseConfigured();
  const [tradeName, setTradeName] = useState(businessProfile.trade_name);
  const [ownerName, setOwnerName] = useState(businessProfile.owner_name);
  const [tradeCategory, setTradeCategory] = useState<TradeCategory>(
    businessProfile.trade_category
  );
  const [taxRateInput, setTaxRateInput] = useState(
    businessProfile.tax_rate_percent ? String(businessProfile.tax_rate_percent) : '0'
  );

  const saveStep2 = () => {
    const rawTax = Number(taxRateInput);
    const safeTax = Number.isFinite(rawTax)
      ? Math.max(0, Math.min(25, Math.round(rawTax * 100) / 100))
      : 0;

    updateBusinessProfile({
      trade_name: tradeName.trim(),
      owner_name: ownerName.trim(),
      trade_category: tradeCategory,
      tax_rate_percent: safeTax,
    });
    triggerHaptic('light');
    setStep(3);
  };

  const handleAccountSubmit = async () => {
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
        showAlert(authMode === 'signin' ? 'Sign In Failed' : 'Sign Up Failed', result.error);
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
        setStep(4);
        return;
      }

      if (result.user) {
        triggerHaptic('success');
        showAlert(
          'Confirm Your Email',
          'Check your inbox and confirm this address, then sign in here. A tester grant is tied to the account and reaches this phone only after you sign in.'
        );
        setAuthMode('signin');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFinishFree = () => {
    completeOnboarding();
    triggerHaptic('success');
    router.replace('/(tabs)');
  };

  const handleViewPro = () => {
    completeOnboarding();
    triggerHaptic('light');
    router.replace('/upgrade');
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor:
            step === 1 ? primitives.colors.forgedCarbon : theme.colors.bgCanvas,
        },
      ]}
    >
      {isFocused ? <StatusBar style={step === 1 ? 'light' : 'auto'} /> : null}
      {/* Top Progress Rail */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + primitives.space.md,
            borderBottomColor:
              step === 1 ? primitives.colors.brushedSteel : theme.colors.borderDefault,
          },
        ]}
      >
        <View style={styles.topRow}>
          <BrandMark
            size={34}
            variant={step === 1 ? 'bare' : 'dark-tile'}
            showWordmark
            themeMode={step === 1 ? 'dark' : theme.mode}
          />
          <Text
            style={[
              theme.typography.monoBadge,
              {
                color:
                  step === 1
                    ? primitives.colors.brushedZinc
                    : theme.colors.textMuted,
              },
            ]}
          >
            STEP {step} OF 4
          </Text>
        </View>

        <View style={styles.progressRail}>
          {[1, 2, 3, 4].map((idx) => {
            const activeOrDone = idx <= step;
            return (
              <View
                key={idx}
                style={[
                  styles.progressSegment,
                  {
                    backgroundColor: activeOrDone
                      ? primitives.colors.safetySignalOrange
                      : step === 1
                        ? primitives.colors.brushedSteel
                        : theme.colors.borderDefault,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.innerContainer}>
            {step === 1 && (
              <View style={styles.stepContainer}>
                <View
                  style={[
                    styles.heroCard,
                    {
                      backgroundColor: primitives.colors.cabCharcoal,
                      borderColor: primitives.colors.brushedSteel,
                    },
                  ]}
                >
                  <View style={styles.heroPill}>
                    <Text
                      style={[
                        styles.heroPillText,
                        { fontFamily: theme.fonts.monoBold },
                      ]}
                    >
                      1-TRUCK FIELD BILLING
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.heroHeadline,
                      { fontFamily: theme.fonts.displayExtraBold },
                    ]}
                  >
                    DICTATE THE JOB. SEND THE PDF IN 20 SECONDS.
                  </Text>

                  <Text
                    style={[
                      styles.heroSubcopy,
                      { fontFamily: theme.fonts.sansRegular },
                    ]}
                  >
                    Built for plumbers, electricians, HVAC techs, mechanics, and solo contractors billing straight from the truck cab.
                  </Text>
                </View>

                <View style={styles.stripList}>
                  <View
                    style={[
                      styles.capabilityStrip,
                      {
                        backgroundColor: primitives.colors.gunmetalCard,
                        borderColor: primitives.colors.brushedSteel,
                      },
                    ]}
                  >
                    <View style={styles.stripIconBox}>
                      <Mic
                        size={iconSizes.md}
                        color={primitives.colors.highVisOrange}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                    </View>
                    <View style={styles.stripTextWrap}>
                      <Text
                        style={[
                          styles.stripTitle,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        Voice-to-PDF Offline or Online
                      </Text>
                      <Text
                        style={[
                          styles.stripDesc,
                          { fontFamily: theme.fonts.sansRegular },
                        ]}
                      >
                        Speak parts and labor in plain English. Deterministic offline parsing works in zero-signal basements.
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.capabilityStrip,
                      {
                        backgroundColor: primitives.colors.gunmetalCard,
                        borderColor: primitives.colors.brushedSteel,
                      },
                    ]}
                  >
                    <View style={styles.stripIconBox}>
                      <Send
                        size={iconSizes.md}
                        color={primitives.colors.highVisOrange}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                    </View>
                    <View style={styles.stripTextWrap}>
                      <Text
                        style={[
                          styles.stripTitle,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        Instant WhatsApp & SMS Delivery
                      </Text>
                      <Text
                        style={[
                          styles.stripDesc,
                          { fontFamily: theme.fonts.sansRegular },
                        ]}
                      >
                        Generate a crisp shop-ticket PDF with your payment link and fire it off before leaving the driveway.
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.capabilityStrip,
                      {
                        backgroundColor: primitives.colors.gunmetalCard,
                        borderColor: primitives.colors.brushedSteel,
                      },
                    ]}
                  >
                    <View style={styles.stripIconBox}>
                      <PhoneMissed
                        size={iconSizes.md}
                        color={primitives.colors.highVisOrange}
                        strokeWidth={iconSizes.strokeWidth}
                      />
                    </View>
                    <View style={styles.stripTextWrap}>
                      <Text
                        style={[
                          styles.stripTitle,
                          { fontFamily: theme.fonts.sansBold },
                        ]}
                      >
                        1-Tap Missed-Call Recovery
                      </Text>
                      <Text
                        style={[
                          styles.stripDesc,
                          { fontFamily: theme.fonts.sansRegular },
                        ]}
                      >
                        Reply to missed job calls in two taps via SMS or WhatsApp before the homeowner calls the next truck.
                      </Text>
                    </View>
                  </View>
                </View>

                <IndustrialButton
                  label="Set Up Your Shop"
                  variant="primary"
                  iconRight={ArrowRight}
                  fullWidth
                  onPress={() => {
                    triggerHaptic('light');
                    setStep(2);
                  }}
                />
              </View>
            )}

            {step === 2 && (
              <View style={styles.stepContainer}>
                <View style={styles.stepIntro}>
                  <Text
                    style={[
                      theme.typography.displayHero,
                      { color: theme.colors.textPrimary },
                    ]}
                  >
                    SHOP TICKET HEADER
                  </Text>
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    This prints on your invoice PDFs and fills in your missed-call text templates automatically.
                  </Text>
                </View>

                <View
                  style={[
                    styles.formCard,
                    shadows.card,
                    {
                      backgroundColor: theme.colors.bgSurface,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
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
                      {TRADE_OPTIONS.map((cat) => {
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
                                  : theme.colors.bgCanvas,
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
                      Default Tax Rate (%)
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
                </View>

                <View style={styles.stepFooterRow}>
                  <View style={styles.backBtnWrap}>
                    <IndustrialButton
                      label="Back"
                      variant="secondary"
                      icon={ArrowLeft}
                      uppercase={false}
                      onPress={() => setStep(1)}
                    />
                  </View>
                  <View style={styles.nextBtnWrap}>
                    <IndustrialButton
                      label="Continue"
                      variant="primary"
                      iconRight={ArrowRight}
                      onPress={saveStep2}
                    />
                  </View>
                </View>
              </View>
            )}

            {step === 3 && (
              <View style={styles.stepContainer}>
                <View style={styles.stepIntro}>
                  <Text
                    style={[
                      theme.typography.displayHero,
                      { color: theme.colors.textPrimary },
                    ]}
                  >
                    CREATE YOUR ACCOUNT
                  </Text>
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Tester Pro is granted to a named account. It cannot reach this phone until you sign in with that email. Invoices stay on this device only until then.
                  </Text>
                </View>

                <View
                  style={[
                    styles.formCard,
                    shadows.card,
                    {
                      backgroundColor: theme.colors.bgSurface,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  {supabaseReady ? (
                    <>
                      <View style={styles.authToggleRow}>
                        {(['signup', 'signin'] as const).map((mode) => {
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
                                {mode === 'signup' ? 'Create account' : 'Sign in'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <View style={styles.fieldGroup}>
                        <Text
                          style={[theme.typography.label, { color: theme.colors.textMuted }]}
                        >
                          Email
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
                            value={authEmail}
                            onChangeText={setAuthEmail}
                            placeholder="you@shop.com"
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
                      </View>

                      <View style={styles.fieldGroup}>
                        <Text
                          style={[theme.typography.label, { color: theme.colors.textMuted }]}
                        >
                          Password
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
                            value={authPassword}
                            onChangeText={setAuthPassword}
                            placeholder="6+ characters"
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
                      </View>
                    </>
                  ) : (
                    <Text
                      style={[
                        theme.typography.body,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      Cloud accounts are not configured in this build. You can keep going, and invoices stay on this phone.
                    </Text>
                  )}
                </View>

                <View style={styles.ctaStack}>
                  {supabaseReady ? (
                    <IndustrialButton
                      label={authMode === 'signin' ? 'Sign In & Continue' : 'Create Account & Continue'}
                      variant="primary"
                      icon={Check}
                      loading={authBusy}
                      fullWidth
                      uppercase={false}
                      onPress={() => void handleAccountSubmit()}
                    />
                  ) : (
                    <IndustrialButton
                      label="Continue"
                      variant="primary"
                      iconRight={ArrowRight}
                      fullWidth
                      onPress={() => setStep(4)}
                    />
                  )}
                  <Pressable
                    onPress={() => {
                      triggerHaptic('light');
                      setStep(4);
                    }}
                    style={styles.backTextLink}
                    accessibilityRole="button"
                    accessibilityLabel="Continue without an account"
                  >
                    <Text
                      style={[
                        theme.typography.caption,
                        { color: theme.colors.textMuted, textAlign: 'center' },
                      ]}
                    >
                      Continue without an account. You stay on the free invoice limit until you sign in from Settings.
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setStep(2)}
                    style={styles.backTextLink}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        theme.typography.caption,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Back to Shop Details
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {step === 4 && (
              <View style={styles.stepContainer}>
                <View style={styles.stepIntro}>
                  <Text
                    style={[
                      theme.typography.displayHero,
                      { color: theme.colors.textPrimary },
                    ]}
                  >
                    {FREE_INVOICE_LIMIT} FREE INVOICES INCLUDED
                  </Text>
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Run two complete jobs from voice dictation to PDF and text delivery with zero card required.
                  </Text>
                </View>

                <View
                  style={[
                    styles.formCard,
                    shadows.card,
                    {
                      backgroundColor: theme.colors.bgSurface,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <QuotaFuelGauge
                    plan="free"
                    invoicesCreatedCount={invoicesCreatedCount}
                  />

                  <View style={styles.quotaBreakdown}>
                    {[
                      '2 full Voice-to-PDF invoices (offline regex + AI cloud parsing)',
                      'Instant PDF export, SMS, and WhatsApp delivery',
                      '3 built-in missed-call quick-reply templates',
                      'Upgrade anytime via Google Play: $129/yr (3-day free trial) or $14.99/mo',
                    ].map((line) => (
                      <View key={line} style={styles.checkRow}>
                        <View style={styles.checkIconCircle}>
                          <Check
                            size={14}
                            color={primitives.colors.paidGreen}
                            strokeWidth={2.5}
                          />
                        </View>
                        <Text
                          style={[
                            theme.typography.body,
                            { color: theme.colors.textPrimary, flex: 1 },
                          ]}
                        >
                          {line}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.ctaStack}>
                  <IndustrialButton
                    label="Start Dictating Free"
                    variant="primary"
                    icon={Mic}
                    fullWidth
                    onPress={handleFinishFree}
                  />
                  <IndustrialButton
                    label="View Pro Plans ($129/yr • 3-Day Trial)"
                    variant="secondary"
                    icon={Zap}
                    fullWidth
                    uppercase={false}
                    onPress={handleViewPro}
                  />
                  <Pressable
                    onPress={() => setStep(3)}
                    style={styles.backTextLink}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        theme.typography.caption,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Back to Account
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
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
  topBar: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: primitives.space.md,
    borderBottomWidth: primitives.borderWidth.structural,
    gap: primitives.space.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressRail: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: primitives.space.lg,
  },
  innerContainer: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  stepContainer: {
    gap: primitives.space.lg,
  },
  heroCard: {
    borderRadius: primitives.radii.lg,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.xl,
    gap: primitives.space.md,
  },
  heroPill: {
    alignSelf: 'flex-start',
    backgroundColor: primitives.colors.orangeWashDark,
    borderColor: primitives.colors.safetySignalOrange,
    borderWidth: 1,
    paddingHorizontal: primitives.space.sm,
    paddingVertical: 4,
    borderRadius: primitives.radii.xs,
  },
  heroPillText: {
    color: primitives.colors.highVisOrange,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  heroHeadline: {
    color: primitives.colors.chalkWhite,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.3,
  },
  heroSubcopy: {
    color: primitives.colors.brushedZinc,
    fontSize: 16,
    lineHeight: 23,
  },
  stripList: {
    gap: primitives.space.md,
  },
  capabilityStrip: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.space.md,
  },
  stripIconBox: {
    width: 44,
    height: 44,
    borderRadius: primitives.radii.sm,
    backgroundColor: primitives.colors.orangeWashDark,
    borderWidth: 1,
    borderColor: primitives.colors.orangeBorderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripTextWrap: {
    flex: 1,
    gap: 4,
  },
  stripTitle: {
    color: primitives.colors.chalkWhite,
    fontSize: 17,
    lineHeight: 22,
  },
  stripDesc: {
    color: primitives.colors.brushedZinc,
    fontSize: 14,
    lineHeight: 20,
  },
  stepIntro: {
    gap: primitives.space.xs,
  },
  formCard: {
    borderRadius: primitives.radii.md,
    borderWidth: primitives.borderWidth.structural,
    padding: primitives.space.lg,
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
    paddingHorizontal: primitives.space.sm,
  },
  authTabText: {
    fontSize: 14,
    lineHeight: 18,
  },
  stepFooterRow: {
    flexDirection: 'row',
    gap: primitives.space.sm,
  },
  backBtnWrap: {
    flex: 1,
  },
  nextBtnWrap: {
    flex: 1.6,
  },
  quotaBreakdown: {
    gap: primitives.space.md,
    paddingTop: primitives.space.xs,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.space.sm,
  },
  checkIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: primitives.colors.paidGreenBgLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  ctaStack: {
    gap: primitives.space.sm,
  },
  backTextLink: {
    minHeight: hitTargets.minCompact,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
