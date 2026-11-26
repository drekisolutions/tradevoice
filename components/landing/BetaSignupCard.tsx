import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Smartphone,
  Sparkles,
  TabletSmartphone,
} from 'lucide-react-native';

import {
  WORKVOICE_LINKS,
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';
import {
  computeRewardProgress,
  normalizeEmail,
  shouldShowRoofbidWhisper,
  submitBetaSignup,
  submitRoofbidInterest,
  type BetaLocalSession,
  type BetaPlatform,
  type BetaPublicSummary,
  type BetaRigCount,
  type BetaTrade,
} from '../../lib/betaApi';

export interface BetaSignupCardProps {
  session: BetaLocalSession | null;
  summary: BetaPublicSummary | null;
  onSignupSuccess: (nextSession: BetaLocalSession) => void;
  onOpenWebCab: () => void;
  onJumpToFeedback: () => void;
}

const PLATFORM_OPTIONS: Array<{ id: BetaPlatform; label: string }> = [
  { id: 'android', label: 'Android Phone' },
  { id: 'ios', label: 'iPhone / iOS' },
  { id: 'both', label: 'Both / Crew Mix' },
];

const TRADE_OPTIONS: Array<{ id: BetaTrade; label: string }> = [
  { id: 'plumbing', label: 'Plumbing' },
  { id: 'electrical', label: 'Electrical' },
  { id: 'hvac', label: 'HVAC' },
  { id: 'roofing_exteriors', label: 'Roofing & Exteriors' },
  { id: 'handyman', label: 'Handyman' },
  { id: 'mechanic', label: 'Mobile Mechanic' },
  { id: 'landscaping', label: 'Landscaping' },
  { id: 'general', label: 'General / Other' },
];

const RIG_OPTIONS: Array<{ id: BetaRigCount; label: string }> = [
  { id: 'solo', label: 'Solo / 1 Rig' },
  { id: '2_to_5', label: '2–5 Trucks' },
  { id: '6_plus', label: '6+ Crew' },
];

function triggerApkDownload(): void {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const anchor = document.createElement('a');
    anchor.href = WORKVOICE_LINKS.apkRelativePath;
    anchor.download = 'WorkVoice-v1.0.1.apk';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return;
  }
  void Linking.openURL(WORKVOICE_LINKS.apkAbsoluteUrl);
}

function getStoreEmailLabel(platform: BetaPlatform): string {
  if (platform === 'android') return 'Google Account (Gmail) for Play Store';
  if (platform === 'ios') return 'Apple ID Email for TestFlight';
  return 'Google Play / Apple ID Email';
}

export function BetaSignupCard({
  session,
  summary,
  onSignupSuccess,
  onOpenWebCab,
  onJumpToFeedback,
}: BetaSignupCardProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [isEditing, setIsEditing] = useState(false);
  const [platform, setPlatform] = useState<BetaPlatform>(
    session?.tester.devicePlatform ?? 'android'
  );
  const [firstName, setFirstName] = useState(session?.tester.firstName ?? '');
  const [shopName, setShopName] = useState(session?.tester.shopName ?? '');
  const [email, setEmail] = useState(session?.tester.email ?? '');
  const [sameStoreEmail, setSameStoreEmail] = useState(true);
  const [storeEmail, setStoreEmail] = useState(session?.tester.storeEmail ?? '');
  const [phone, setPhone] = useState(session?.tester.phone ?? '');
  const [primaryTrade, setPrimaryTrade] = useState<BetaTrade>(
    session?.tester.primaryTrade ?? 'plumbing'
  );
  const [rigCount, setRigCount] = useState<BetaRigCount>(
    session?.tester.rigCount ?? 'solo'
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roofbidBusy, setRoofbidBusy] = useState(false);
  const [roofbidSent, setRoofbidSent] = useState(
    Boolean(session?.tester.interestedInRoofbid)
  );
  const [roofbidErr, setRoofbidErr] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    setPlatform(session.tester.devicePlatform);
    setFirstName(session.tester.firstName);
    setShopName(session.tester.shopName);
    setEmail(session.tester.email);
    setPhone(session.tester.phone);
    setPrimaryTrade(session.tester.primaryTrade);
    setRigCount(session.tester.rigCount);
    setRoofbidSent(Boolean(session.tester.interestedInRoofbid));
    if (
      session.tester.storeEmail &&
      normalizeEmail(session.tester.storeEmail) !== normalizeEmail(session.tester.email)
    ) {
      setSameStoreEmail(false);
      setStoreEmail(session.tester.storeEmail);
    }
  }, [session]);

  const handleSubmit = async () => {
    const cleanFirst = firstName.trim();
    const cleanEmail = normalizeEmail(email);
    const cleanStoreEmail = sameStoreEmail
      ? cleanEmail
      : normalizeEmail(storeEmail);

    if (!cleanFirst) {
      setErrorMsg('Enter your first name so we can tag your Founding Crew pass.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Enter a valid email address for beta Pro unlock & store cutover.');
      return;
    }
    if (!sameStoreEmail && (!cleanStoreEmail || !cleanStoreEmail.includes('@'))) {
      setErrorMsg(`Enter a valid ${getStoreEmailLabel(platform)}.`);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await submitBetaSignup({
        firstName: cleanFirst,
        shopName: shopName.trim(),
        email: cleanEmail,
        storeEmail: cleanStoreEmail,
        testerOptIn: true,
        phone: phone.trim(),
        primaryTrade,
        rigCount,
        devicePlatform: platform,
      });

      if (!res.ok || !res.tester) {
        setErrorMsg(res.error ?? 'Could not save your registration. Try again shortly.');
        return;
      }

      const nextSession: BetaLocalSession = {
        tester: res.tester,
        testerToken: res.testerToken,
        showRoofbidWhisper: res.showRoofbidWhisper,
        savedAt: new Date().toISOString(),
      };
      setIsEditing(false);
      onSignupSuccess(nextSession);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoofbidWhisperClick = async () => {
    if (!session) return;
    setRoofbidErr(null);
    setRoofbidBusy(true);
    try {
      const res = await submitRoofbidInterest({
        email: session.tester.email,
        companyName: session.tester.shopName,
        testerToken: session.testerToken,
      });
      if (!res.ok) {
        setRoofbidErr(res.error ?? 'Unable to record RoofBid interest right now.');
        return;
      }
      setRoofbidSent(true);
      onSignupSuccess({
        ...session,
        tester: {
          ...session.tester,
          interestedInRoofbid: true,
        },
        savedAt: new Date().toISOString(),
      });
    } finally {
      setRoofbidBusy(false);
    }
  };

  const showUnlocked = Boolean(session && !isEditing);
  const activeTester = session?.tester;
  const reward = computeRewardProgress(activeTester?.feedbackCount ?? 0);
  const showAndroid =
    activeTester?.devicePlatform === 'android' || activeTester?.devicePlatform === 'both';
  const showIos =
    activeTester?.devicePlatform === 'ios' || activeTester?.devicePlatform === 'both';
  const showWhisper =
    Boolean(activeTester) &&
    shouldShowRoofbidWhisper(
      activeTester?.primaryTrade ?? 'general',
      activeTester?.rigCount ?? 'solo'
    );

  return (
    <View style={[styles.grid, isWide && styles.gridWide]}>
      {/* Left Column — Founding Offer & Official Store Cutover */}
      <View style={[styles.offerCol, isWide && styles.offerColWide]}>
        <Text style={drekiTypography.kicker}>FOUNDING FIELD CREW · $0 TODAY</Text>
        <Text accessibilityRole="header" style={styles.offerTitle}>
          Free Unlimited Pro Today. Earn a Full Year Free.
        </Text>
        <Text style={styles.offerLead}>
          Skip the app store waiting room. Join our direct field beta, run unlimited
          voice-to-PDF invoices from your cab today, and lock in your permanent rate.
        </Text>

        <View style={styles.offerBullets}>
          <View style={styles.offerBulletCard}>
            <Text style={styles.offerBulletHeading}>1. Unlimited Pro During Beta</Text>
            <Text style={styles.offerBulletBody}>
              No 2-invoice cap. Every registered Founding Crew email unlocks unlimited
              invoices, PDF export, and missed-call lead templates immediately.
            </Text>
          </View>

          <View style={styles.offerBulletCard}>
            <Text style={styles.offerBulletHeading}>
              2. Log 3 Field Reports → Earn 1 Full Year Free
            </Text>
            <Text style={styles.offerBulletBody}>
              Submit 3+ bug reports, feature wishes, or integration votes below and lock in
              1 Full Year of WorkVoice Pro Free (or 50% off for life when v1.0 exits beta).
            </Text>
          </View>

          <View style={[styles.offerBulletCard, styles.cutoverCard]}>
            <Text style={styles.cutoverHeading}>
              3. Today vs. Official Store Cutover
            </Text>
            <Text style={styles.offerBulletBody}>
              <Text style={styles.boldInline}>Today:</Text> Instant access via Signed
              Android <Text style={styles.monoInline}>.apk</Text> + iPhone/Android Web
              Truck-Cab.
            </Text>
            <Text style={styles.offerBulletBody}>
              <Text style={styles.boldInline}>Official Store Cutover:</Text> You&apos;re
              registered on our Official Tester Roster — as we roll out on Google Play and
              Apple TestFlight / App Store, you get automatic store access and your
              Founding Pro status + synced invoices carry over seamlessly.
            </Text>
          </View>
        </View>

        {summary && summary.ok ? (
          <View style={styles.liveStatsBar}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>
                {summary.registeredCrewCount} / {summary.foundingCap}
              </Text>
              <Text style={styles.statLabel}>CREW REGISTERED</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{summary.totalFeedbackCount}</Text>
              <Text style={styles.statLabel}>REPORTS LOGGED</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{summary.iosWaitlistCount}</Text>
              <Text style={styles.statLabel}>TESTFLIGHT QUEUE</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Right Column — Sign-Up Gate OR Unlocked Direct Launch Vault */}
      <View style={[styles.formCol, isWide && styles.formColWide]}>
        <View style={[drekiCardStyles.goldTopCard, styles.formCard]}>
          {!showUnlocked ? (
            <View style={styles.formInner}>
              <View style={styles.formHeaderRow}>
                <View style={styles.formHeaderLeft}>
                  <Text style={drekiTypography.kicker}>20-SECOND REGISTRATION</Text>
                  <Text style={styles.formTitle}>Claim Your Founding Crew Pass</Text>
                </View>
                {session ? (
                  <Pressable
                    onPress={() => setIsEditing(false)}
                    accessibilityRole="button"
                    style={styles.cancelEditBtn}
                  >
                    <Text style={styles.cancelEditText}>Back to Downloads</Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Platform Pills */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>PRIMARY DEVICE IN THE CAB</Text>
                <View style={styles.pillRow}>
                  {PLATFORM_OPTIONS.map((opt) => {
                    const active = platform === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setPlatform(opt.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            active && styles.choicePillTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Name + Shop */}
              <View style={styles.twoColInputs}>
                <View style={styles.halfInput}>
                  <Text style={styles.fieldLabel}>FIRST NAME *</Text>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Brett"
                    placeholderTextColor={drekiColors.smoke}
                    accessibilityLabel="First name"
                    style={styles.textInput}
                  />
                </View>
                <View style={styles.halfInput}>
                  <Text style={styles.fieldLabel}>SHOP / BUSINESS NAME</Text>
                  <TextInput
                    value={shopName}
                    onChangeText={setShopName}
                    placeholder="Apex Mechanical"
                    placeholderTextColor={drekiColors.smoke}
                    accessibilityLabel="Shop or business name"
                    style={styles.textInput}
                  />
                </View>
              </View>

              {/* Email + Store Cutover Email Checkbox */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>EMAIL (PRO UNLOCK &amp; UPDATES) *</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@yourshop.com"
                  placeholderTextColor={drekiColors.smoke}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  accessibilityLabel="Email address"
                  style={styles.textInput}
                />

                <Pressable
                  onPress={() => setSameStoreEmail((prev) => !prev)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: sameStoreEmail }}
                  style={styles.checkboxRow}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      sameStoreEmail && styles.checkboxBoxChecked,
                    ]}
                  >
                    {sameStoreEmail ? (
                      <Check size={14} color={drekiColors.obsidian} strokeWidth={2.5} />
                    ) : null}
                  </View>
                  <Text style={styles.checkboxLabel}>
                    Use same email for Google Play / Apple TestFlight invite
                  </Text>
                </Pressable>

                {!sameStoreEmail ? (
                  <View style={styles.subFieldWrap}>
                    <Text style={styles.fieldLabel}>
                      {getStoreEmailLabel(platform).toUpperCase()} *
                    </Text>
                    <TextInput
                      value={storeEmail}
                      onChangeText={setStoreEmail}
                      placeholder={
                        platform === 'android'
                          ? 'yourname@gmail.com'
                          : 'your-apple-id@icloud.com'
                      }
                      placeholderTextColor={drekiColors.smoke}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      accessibilityLabel={getStoreEmailLabel(platform)}
                      style={styles.textInput}
                    />
                  </View>
                ) : null}
              </View>

              {/* Mobile Phone */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>MOBILE PHONE (OPTIONAL)</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="(555) 234-5678 — text me the APK / store link"
                  placeholderTextColor={drekiColors.smoke}
                  keyboardType="phone-pad"
                  accessibilityLabel="Mobile phone optional"
                  style={styles.textInput}
                />
              </View>

              {/* Primary Trade */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>PRIMARY TRADE</Text>
                <View style={styles.pillRow}>
                  {TRADE_OPTIONS.map((opt) => {
                    const active = primaryTrade === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setPrimaryTrade(opt.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.tradePill, active && styles.choicePillActive]}
                      >
                        <Text
                          style={[
                            styles.tradePillText,
                            active && styles.choicePillTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Crew Size */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>CREW SIZE</Text>
                <View style={styles.pillRow}>
                  {RIG_OPTIONS.map((opt) => {
                    const active = rigCount === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setRigCount(opt.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            active && styles.choicePillTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Unlock founding access and join tester roster"
                style={({ pressed }) => [
                  styles.submitBtn,
                  pressed && styles.submitBtnPressed,
                  submitting && styles.submitBtnDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={drekiColors.obsidian} />
                ) : (
                  <>
                    <Text style={styles.submitBtnText}>
                      UNLOCK DIRECT ACCESS &amp; JOIN ROSTER
                    </Text>
                    <ArrowRight size={17} color={drekiColors.obsidian} strokeWidth={2.2} />
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            /* UNLOCKED STATE */
            <View style={styles.unlockedInner}>
              <View style={styles.unlockedHeader}>
                <View style={styles.unlockedIdentity}>
                  <View style={styles.rosterBadge}>
                    <CheckCircle2
                      size={13}
                      color={drekiColors.victoryGreenLight}
                      strokeWidth={2}
                    />
                    <Text style={styles.rosterBadgeText}>OFFICIAL TESTER ROSTER</Text>
                  </View>
                  <Text style={styles.unlockedTitle}>
                    Welcome aboard, {activeTester?.firstName}
                  </Text>
                  <Text style={styles.unlockedSub}>
                    {activeTester?.email} · Store invite queued for{' '}
                    {activeTester?.storeEmail || activeTester?.email}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setIsEditing(true)}
                  accessibilityRole="button"
                  style={styles.editDetailsBtn}
                >
                  <Text style={styles.editDetailsText}>Edit Details</Text>
                </Pressable>
              </View>

              {/* Founding Reward Progress Bar */}
              <View
                style={[
                  styles.rewardBox,
                  reward.unlocked && styles.rewardBoxUnlocked,
                ]}
              >
                <View style={styles.rewardTopRow}>
                  <View style={styles.rewardTitleRow}>
                    <Award
                      size={16}
                      color={
                        reward.unlocked
                          ? drekiColors.victoryGreenLight
                          : drekiColors.dragonGoldLight
                      }
                      strokeWidth={2}
                    />
                    <Text style={styles.rewardHeading}>
                      {reward.unlocked
                        ? '3/3 FOUNDING YEAR UNLOCKED'
                        : `Founding Reward: ${reward.count} / ${reward.rewardTarget} Field Reports Logged`}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.rewardPct,
                      reward.unlocked && styles.rewardPctUnlocked,
                    ]}
                  >
                    {reward.percent}%
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(reward.percent, reward.count > 0 ? 12 : 4)}%`,
                        backgroundColor: reward.unlocked
                          ? drekiColors.victoryGreen
                          : drekiColors.dragonGold,
                      },
                    ]}
                  />
                </View>

                <View style={styles.rewardBottomRow}>
                  <Text style={styles.rewardHint}>
                    {reward.unlocked
                      ? 'Your 1 Year Free Pro + 50% Lifetime Rate Lock is permanently tied to your email.'
                      : `Log ${reward.remaining} more report${reward.remaining === 1 ? '' : 's'} below to lock in 1 Full Year of Pro Free.`}
                  </Text>
                  <Pressable onPress={onJumpToFeedback} style={styles.jumpFeedbackBtn}>
                    <Text style={styles.jumpFeedbackText}>Log Report →</Text>
                  </Pressable>
                </View>
              </View>

              {/* Android / Both Direct APK + QR */}
              {showAndroid ? (
                <View style={styles.platformVault}>
                  <View style={styles.vaultTitleRow}>
                    <Smartphone
                      size={16}
                      color={drekiColors.emberOrange}
                      strokeWidth={2}
                    />
                    <Text style={styles.vaultTitle}>ANDROID DIRECT INSTALL (v1.0.1)</Text>
                  </View>

                  <View style={styles.androidSplit}>
                    <View style={styles.androidActionsCol}>
                      <Pressable
                        onPress={triggerApkDownload}
                        accessibilityRole="button"
                        accessibilityLabel="Download Signed Android APK v1.0.1"
                        style={({ pressed }) => [
                          styles.apkBtn,
                          pressed && styles.submitBtnPressed,
                        ]}
                      >
                        <Download
                          size={17}
                          color={drekiColors.obsidian}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.apkBtnText}>
                          DOWNLOAD SIGNED .APK (v1.0.1)
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={onOpenWebCab}
                        accessibilityRole="button"
                        style={styles.webCabOutlineBtn}
                      >
                        <TabletSmartphone
                          size={16}
                          color={drekiColors.dragonGoldLight}
                          strokeWidth={1.75}
                        />
                        <Text style={styles.webCabOutlineText}>
                          Open Live Web Truck-Cab
                        </Text>
                      </Pressable>

                      <View style={styles.stepsList}>
                        <Text style={styles.stepItem}>
                          1. Tap Download .apk on your Android phone (or scan the QR).
                        </Text>
                        <Text style={styles.stepItem}>
                          2. Allow Chrome &ldquo;Install unknown apps&rdquo; once when prompted.
                        </Text>
                        <Text style={styles.stepItem}>
                          3. Sign in with your beta email inside Shop → Unlimited Pro unlocks automatically.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.qrCard}>
                      <Image
                        source={require('../../assets/qr-android-apk.png')}
                        style={styles.qrImage}
                        accessibilityLabel="QR code to download WorkVoice Android APK"
                      />
                      <Text style={styles.qrCaption}>Scan with Android Camera</Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {/* iPhone / iOS / Both TestFlight + Web Cab PWA */}
              {showIos ? (
                <View style={[styles.platformVault, styles.iosVault]}>
                  <View style={styles.vaultTitleRow}>
                    <View style={styles.iosBadge}>
                      <Text style={styles.iosBadgeText}>
                        PRIORITY iOS TESTFLIGHT INVITE LOCKED IN
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.iosDesc}>
                    Your Apple ID ({activeTester?.storeEmail || activeTester?.email}) is
                    queued for our TestFlight &amp; App Store cutover. Run the full
                    voice-to-PDF truck-cab right in Safari today:
                  </Text>

                  <Pressable
                    onPress={onOpenWebCab}
                    accessibilityRole="button"
                    accessibilityLabel="Use on iPhone today and launch Web Truck-Cab"
                    style={({ pressed }) => [
                      styles.iosLaunchBtn,
                      pressed && styles.iosLaunchBtnPressed,
                    ]}
                  >
                    <TabletSmartphone
                      size={17}
                      color={drekiColors.ivory}
                      strokeWidth={2}
                    />
                    <Text style={styles.iosLaunchBtnText}>
                      USE ON iPHONE TODAY — LAUNCH WEB TRUCK-CAB
                    </Text>
                  </Pressable>

                  <View style={styles.safariCard}>
                    <Text style={styles.safariCardTitle}>
                      2-STEP iPHONE HOME SCREEN INSTALL (SAFARI)
                    </Text>
                    <Text style={styles.stepItem}>
                      1. Tap &ldquo;Launch Web Truck-Cab&rdquo; above inside iPhone Safari.
                    </Text>
                    <Text style={styles.stepItem}>
                      2. Tap the Safari Share icon → &ldquo;Add to Home Screen&rdquo; for
                      full-screen cab mode.
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Subtle RoofBid AI Placement #1 — Conditional Trade/Crew Whisper */}
              {showWhisper ? (
                <View style={styles.roofbidWhisper}>
                  <View style={styles.whisperHeader}>
                    <Sparkles
                      size={15}
                      color={drekiColors.dragonGoldLight}
                      strokeWidth={1.75}
                    />
                    <Text style={styles.whisperKicker}>
                      ROOFING &amp; MULTI-CREW PILOT · 5 FOUNDING SPOTS
                    </Text>
                  </View>
                  <Text style={styles.whisperBody}>
                    Running roofing or exterior crews? Dreki Solutions is opening 5 Founding
                    Company spots for <Text style={styles.boldInline}>RoofBid AI</Text> —
                    calibrated roof section takeoffs, pitch/waste/margin worksheets &amp;
                    automated bid ops.
                  </Text>

                  <View style={styles.whisperActions}>
                    {roofbidSent ? (
                      <View style={styles.whisperConfirmed}>
                        <CheckCircle2
                          size={15}
                          color={drekiColors.victoryGreenLight}
                          strokeWidth={2}
                        />
                        <Text style={styles.whisperConfirmedText}>
                          RoofBid AI Founding Brief recorded for {activeTester?.email}.
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => void handleRoofbidWhisperClick()}
                        disabled={roofbidBusy}
                        accessibilityRole="button"
                        style={styles.whisperBtn}
                      >
                        {roofbidBusy ? (
                          <ActivityIndicator
                            size="small"
                            color={drekiColors.dragonGoldLight}
                          />
                        ) : (
                          <>
                            <Text style={styles.whisperBtnText}>
                              Request RoofBid AI Founding Brief
                            </Text>
                            <ArrowUpRight
                              size={14}
                              color={drekiColors.dragonGoldLight}
                              strokeWidth={2}
                            />
                          </>
                        )}
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => void Linking.openURL(WORKVOICE_LINKS.roofbidUrl)}
                      accessibilityRole="link"
                      style={styles.whisperLinkBtn}
                    >
                      <Text style={styles.whisperLinkText}>Preview RoofBid AI</Text>
                      <ExternalLink
                        size={13}
                        color={drekiColors.smokeLight}
                        strokeWidth={1.75}
                      />
                    </Pressable>
                  </View>
                  {roofbidErr ? <Text style={styles.errorText}>{roofbidErr}</Text> : null}
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'column',
    gap: 28,
  },
  gridWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 32,
  },
  offerCol: {
    gap: 14,
  },
  offerColWide: {
    flex: 0.92,
  },
  formCol: {
    width: '100%',
  },
  formColWide: {
    flex: 1.08,
  },
  offerTitle: {
    fontFamily: drekiFonts.cinzelRegular,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 0.4,
    color: drekiColors.ivory,
  },
  offerLead: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 16,
    lineHeight: 24,
    color: drekiColors.smokeLight,
  },
  offerBullets: {
    gap: 12,
    marginTop: 6,
  },
  offerBulletCard: {
    backgroundColor: drekiColors.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
    padding: 16,
    gap: 6,
  },
  cutoverCard: {
    borderLeftWidth: 3,
    borderLeftColor: drekiColors.steelBlue,
  },
  offerBulletHeading: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 15,
    lineHeight: 21,
    color: drekiColors.dragonGoldLight,
  },
  cutoverHeading: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 15,
    lineHeight: 21,
    color: drekiColors.steelBlueLight,
  },
  offerBulletBody: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 21,
    color: drekiColors.ivory,
  },
  boldInline: {
    fontFamily: drekiFonts.interSemiBold,
    color: drekiColors.ivory,
  },
  monoInline: {
    fontFamily: drekiFonts.monoBold,
    color: drekiColors.dragonGoldLight,
  },
  liveStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: drekiColors.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 18,
    lineHeight: 24,
    color: drekiColors.dragonGoldLight,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: drekiColors.smokeLight,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: drekiColors.hairline,
  },
  formCard: {
    padding: 22,
  },
  formInner: {
    gap: 16,
  },
  formHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  formHeaderLeft: {
    gap: 4,
    flex: 1,
  },
  formTitle: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 22,
    lineHeight: 28,
    color: drekiColors.ivory,
  },
  cancelEditBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  cancelEditText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.0,
    color: drekiColors.smokeLight,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tradePill: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePillActive: {
    backgroundColor: drekiColors.dragonGold16,
    borderColor: drekiColors.dragonGold,
  },
  choicePillText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
  },
  tradePillText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
  },
  choicePillTextActive: {
    color: drekiColors.dragonGoldLight,
  },
  twoColInputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  halfInput: {
    flex: 1,
    minWidth: 180,
    gap: 8,
  },
  textInput: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    paddingHorizontal: 14,
    fontFamily: drekiFonts.interRegular,
    fontSize: 16,
    color: drekiColors.ivory,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    backgroundColor: drekiColors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: drekiColors.dragonGoldLight,
    borderColor: drekiColors.dragonGoldLight,
  },
  checkboxLabel: {
    flex: 1,
    fontFamily: drekiFonts.interMedium,
    fontSize: 14,
    lineHeight: 20,
    color: drekiColors.ivory,
  },
  subFieldWrap: {
    gap: 8,
    paddingTop: 4,
  },
  errorBanner: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: drekiColors.crimson15,
    borderWidth: 1,
    borderColor: drekiColors.crimson,
  },
  errorText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.crimsonLight,
  },
  submitBtn: {
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: drekiColors.emberOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  submitBtnPressed: {
    backgroundColor: drekiColors.emberOrangeHover,
    opacity: 0.95,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.0,
    color: drekiColors.obsidian,
  },
  unlockedInner: {
    gap: 18,
  },
  unlockedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  unlockedIdentity: {
    flex: 1,
    gap: 6,
  },
  rosterBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: drekiColors.victoryGreen15,
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen35,
  },
  rosterBadgeText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: drekiColors.victoryGreenLight,
  },
  unlockedTitle: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 22,
    lineHeight: 28,
    color: drekiColors.ivory,
  },
  unlockedSub: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.smokeLight,
  },
  editDetailsBtn: {
    minHeight: 40,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  editDetailsText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  rewardBox: {
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    padding: 14,
    gap: 10,
  },
  rewardBoxUnlocked: {
    borderColor: drekiColors.victoryGreen,
    backgroundColor: drekiColors.victoryGreen15,
  },
  rewardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rewardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  rewardHeading: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.ivory,
  },
  rewardPct: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
    fontVariant: ['tabular-nums'],
  },
  rewardPctUnlocked: {
    color: drekiColors.victoryGreenLight,
  },
  progressTrack: {
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  rewardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  rewardHint: {
    flex: 1,
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
  },
  jumpFeedbackBtn: {
    minHeight: 36,
    justifyContent: 'center',
  },
  jumpFeedbackText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  platformVault: {
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    padding: 16,
    gap: 12,
  },
  iosVault: {
    borderColor: drekiColors.steelBlue35,
  },
  vaultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vaultTitle: {
    fontFamily: drekiFonts.interBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.0,
    color: drekiColors.ivory,
  },
  androidSplit: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    alignItems: 'flex-start',
  },
  androidActionsCol: {
    flex: 1,
    minWidth: 220,
    gap: 10,
  },
  apkBtn: {
    minHeight: 50,
    borderRadius: 8,
    backgroundColor: drekiColors.emberOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 14,
  },
  apkBtnText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: 0.8,
    color: drekiColors.obsidian,
  },
  webCabOutlineBtn: {
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  webCabOutlineText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  stepsList: {
    gap: 5,
    paddingTop: 4,
  },
  stepItem: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.smokeLight,
  },
  qrCard: {
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: drekiColors.obsidian,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
  },
  qrImage: {
    width: 124,
    height: 124,
    borderRadius: 4,
  },
  qrCaption: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 11,
    lineHeight: 15,
    color: drekiColors.smokeLight,
  },
  iosBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: drekiColors.steelBlue15,
    borderWidth: 1,
    borderColor: drekiColors.steelBlue35,
  },
  iosBadgeText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    color: drekiColors.steelBlueLight,
  },
  iosDesc: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 20,
    color: drekiColors.ivory,
  },
  iosLaunchBtn: {
    minHeight: 50,
    borderRadius: 8,
    backgroundColor: drekiColors.steelBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 14,
  },
  iosLaunchBtnPressed: {
    opacity: 0.9,
  },
  iosLaunchBtnText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: 0.8,
    color: drekiColors.ivory,
  },
  safariCard: {
    backgroundColor: drekiColors.obsidian,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    padding: 12,
    gap: 5,
  },
  safariCardTitle: {
    fontFamily: drekiFonts.interBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    color: drekiColors.steelBlueLight,
    marginBottom: 2,
  },
  roofbidWhisper: {
    backgroundColor: drekiColors.dragonGold10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold,
    padding: 14,
    gap: 10,
  },
  whisperHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  whisperKicker: {
    fontFamily: drekiFonts.interBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    color: drekiColors.dragonGoldLight,
  },
  whisperBody: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 20,
    color: drekiColors.ivory,
  },
  whisperActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  whisperBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.charcoal,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  whisperBtnText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  whisperConfirmed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  whisperConfirmedText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.victoryGreenLight,
  },
  whisperLinkBtn: {
    minHeight: 44,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  whisperLinkText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    color: drekiColors.smokeLight,
  },
});

export default BetaSignupCard;
