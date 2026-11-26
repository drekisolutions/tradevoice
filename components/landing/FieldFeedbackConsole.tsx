import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Bug,
  Check,
  CheckCircle2,
  Lightbulb,
  Plug,
  Send,
} from 'lucide-react-native';

import {
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';
import {
  INTEGRATION_OPTIONS,
  computeRewardProgress,
  normalizeEmail,
  submitFieldFeedback,
  type BetaLocalSession,
  type BetaPublicSummary,
  type BugArea,
  type BugSeverity,
  type FeedbackType,
  type FieldFeedbackResponse,
} from '../../lib/betaApi';

export interface FieldFeedbackConsoleProps {
  session: BetaLocalSession | null;
  summary: BetaPublicSummary | null;
  onFeedbackSuccess: (res: FieldFeedbackResponse, submittedEmail: string) => void;
  onJumpToOffer: () => void;
}

const BUG_AREAS: Array<{ id: BugArea; label: string }> = [
  { id: 'voice_mic', label: 'Voice Dictation' },
  { id: 'invoice_pdf', label: 'Invoice Math / PDF' },
  { id: 'missed_call_sms', label: 'Missed-Call Text' },
  { id: 'offline_sync', label: 'Offline / Sync' },
  { id: 'install_setup', label: 'APK / Web Cab Setup' },
];

const BUG_SEVERITIES: Array<{ id: BugSeverity; label: string }> = [
  { id: 'minor', label: 'Minor' },
  { id: 'slowed_down', label: 'Slowed Me Down' },
  { id: 'blocked_job', label: 'Cost Me Time on Site' },
];

const FEATURE_WISH_CHIPS = [
  'Estimate -> Invoice Toggle',
  'Saved Parts Pricebook',
  'Job Photos on PDF',
  'Glass Signature',
  'Spanish / Bilingual Voice',
] as const;

export function FieldFeedbackConsole({
  session,
  summary,
  onFeedbackSuccess,
  onJumpToOffer,
}: FieldFeedbackConsoleProps) {
  const [activeTab, setActiveTab] = useState<FeedbackType>('bug');
  const [reporterEmail, setReporterEmail] = useState(session?.tester.email ?? '');

  // Bug fields
  const [bugArea, setBugArea] = useState<BugArea>('voice_mic');
  const [bugSeverity, setBugSeverity] = useState<BugSeverity>('slowed_down');
  const [deviceInfo, setDeviceInfo] = useState('');
  const [bugTitle, setBugTitle] = useState('');
  const [bugDetails, setBugDetails] = useState('');

  // Feature fields
  const [selectedWish, setSelectedWish] = useState<string>('');
  const [featureTitle, setFeatureTitle] = useState('');
  const [featureDetails, setFeatureDetails] = useState('');

  // Integration vote fields
  const [selectedIntegrations, setSelectedIntegrations] = useState<string[]>([]);
  const [integrationNote, setIntegrationNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    feedbackCount: number;
    unlocked: boolean;
  } | null>(null);

  useEffect(() => {
    if (session?.tester.email && !reporterEmail) {
      setReporterEmail(session.tester.email);
    }
  }, [reporterEmail, session?.tester.email]);

  const toggleIntegration = (id: string) => {
    setSelectedIntegrations((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectWish = (wish: string) => {
    setSelectedWish(wish);
    if (!featureTitle.trim()) {
      setFeatureTitle(wish);
    }
  };

  const handleSubmit = async () => {
    const cleanEmail = normalizeEmail(reporterEmail || session?.tester.email || '');
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(
        'Enter your Founding Crew email so this report counts toward your 3/3 Free Year reward.'
      );
      return;
    }

    let title = '';
    let details = '';

    if (activeTab === 'bug') {
      title = bugTitle.trim() || `Bug in ${BUG_AREAS.find((a) => a.id === bugArea)?.label ?? bugArea}`;
      details = bugDetails.trim();
      if (!details && !bugTitle.trim()) {
        setErrorMsg('Describe what happened so we can fix it fast.');
        return;
      }
    } else if (activeTab === 'feature') {
      title = featureTitle.trim() || selectedWish;
      details = featureDetails.trim();
      if (!title && !details) {
        setErrorMsg('Pick a trade wish chip or describe the workflow you want.');
        return;
      }
      if (!title) title = details.slice(0, 72);
    } else {
      if (selectedIntegrations.length === 0 && !integrationNote.trim()) {
        setErrorMsg('Select at least one integration or name the software you use.');
        return;
      }
      title =
        selectedIntegrations.length > 0
          ? `Integration votes (${selectedIntegrations.length})`
          : 'Custom integration request';
      details = integrationNote.trim();
    }

    setErrorMsg(null);
    setSuccessInfo(null);
    setSubmitting(true);

    try {
      const res = await submitFieldFeedback({
        email: cleanEmail,
        testerToken:
          session && normalizeEmail(session.tester.email) === cleanEmail
            ? session.testerToken
            : undefined,
        feedbackType: activeTab,
        area: activeTab === 'bug' ? bugArea : undefined,
        severity: activeTab === 'bug' ? bugSeverity : 'normal',
        title,
        details,
        integrations: activeTab === 'integration' ? selectedIntegrations : undefined,
        deviceInfo: activeTab === 'bug' ? deviceInfo.trim() : undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not submit report. Make sure you registered your email above.');
        return;
      }

      if (activeTab === 'bug') {
        setBugTitle('');
        setBugDetails('');
      } else if (activeTab === 'feature') {
        setSelectedWish('');
        setFeatureTitle('');
        setFeatureDetails('');
      } else {
        setSelectedIntegrations([]);
        setIntegrationNote('');
      }

      const progress = computeRewardProgress(res.feedbackCount);
      setSuccessInfo({
        message: progress.unlocked
          ? 'Report logged — 3/3 Founding Year of WorkVoice Pro is UNLOCKED on your email!'
          : `Report logged (${progress.count} / ${progress.rewardTarget}). ${progress.remaining} more to unlock 1 Full Year of Pro Free.`,
        feedbackCount: progress.count,
        unlocked: progress.unlocked,
      });
      onFeedbackSuccess(res, cleanEmail);
    } finally {
      setSubmitting(false);
    }
  };

  const currentReward = computeRewardProgress(session?.tester.feedbackCount ?? 0);
  const liveVotes = summary?.integrationVotes ?? {};

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionHeaderText}>
          <Text style={drekiTypography.kicker}>FIELD DISPATCH CONSOLE · DIRECT TO THE BUILDER</Text>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Shape WorkVoice &amp; Unlock Your Founding Year
          </Text>
        </View>

        <View
          style={[
            styles.progressPill,
            currentReward.unlocked && styles.progressPillUnlocked,
          ]}
        >
          <Text
            style={[
              styles.progressPillText,
              currentReward.unlocked && styles.progressPillTextUnlocked,
            ]}
          >
            {currentReward.unlocked
              ? '3/3 FOUNDING YEAR UNLOCKED'
              : `${currentReward.count} / ${currentReward.rewardTarget} REPORTS LOGGED`}
          </Text>
        </View>
      </View>

      <View style={[drekiCardStyles.goldTopCard, styles.consoleCard]}>
        {/* 3-Tab Tactical Switcher */}
        <View style={styles.tabsRow}>
          <Pressable
            onPress={() => {
              setActiveTab('bug');
              setErrorMsg(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'bug' }}
            style={[styles.tabBtn, activeTab === 'bug' && styles.tabBtnActive]}
          >
            <Bug
              size={16}
              color={
                activeTab === 'bug'
                  ? drekiColors.dragonGoldLight
                  : drekiColors.smokeLight
              }
              strokeWidth={1.75}
            />
            <Text
              style={[styles.tabText, activeTab === 'bug' && styles.tabTextActive]}
            >
              Bug Report
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setActiveTab('feature');
              setErrorMsg(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'feature' }}
            style={[styles.tabBtn, activeTab === 'feature' && styles.tabBtnActive]}
          >
            <Lightbulb
              size={16}
              color={
                activeTab === 'feature'
                  ? drekiColors.dragonGoldLight
                  : drekiColors.smokeLight
              }
              strokeWidth={1.75}
            />
            <Text
              style={[styles.tabText, activeTab === 'feature' && styles.tabTextActive]}
            >
              Feature Request
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setActiveTab('integration');
              setErrorMsg(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'integration' }}
            style={[styles.tabBtn, activeTab === 'integration' && styles.tabBtnActive]}
          >
            <Plug
              size={16}
              color={
                activeTab === 'integration'
                  ? drekiColors.dragonGoldLight
                  : drekiColors.smokeLight
              }
              strokeWidth={1.75}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'integration' && styles.tabTextActive,
              ]}
            >
              Integration Vote
            </Text>
          </Pressable>
        </View>

        {/* Reporter Email Input */}
        <View style={styles.emailBar}>
          <View style={styles.emailCol}>
            <Text style={styles.fieldLabel}>
              TESTER EMAIL (CREDITS YOUR 3/3 FOUNDING REWARD) *
            </Text>
            <TextInput
              value={reporterEmail}
              onChangeText={setReporterEmail}
              placeholder="Same email you used to claim Founding Access"
              placeholderTextColor={drekiColors.smoke}
              keyboardType="email-address"
              autoCapitalize="none"
              accessibilityLabel="Tester email for feedback credit"
              style={styles.textInput}
            />
          </View>
          {!session ? (
            <Pressable onPress={onJumpToOffer} style={styles.needSignupBtn}>
              <Text style={styles.needSignupText}>Not registered yet? Claim Pass ↑</Text>
            </Pressable>
          ) : null}
        </View>

        {/* TAB A: BUG REPORT */}
        {activeTab === 'bug' ? (
          <View style={styles.tabBody}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>WHERE DID IT HAPPEN?</Text>
              <View style={styles.pillRow}>
                {BUG_AREAS.map((area) => {
                  const active = bugArea === area.id;
                  return (
                    <Pressable
                      key={area.id}
                      onPress={() => setBugArea(area.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.chipBtn, active && styles.chipBtnActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {area.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.splitRow}>
              <View style={styles.splitHalf}>
                <Text style={styles.fieldLabel}>JOBSITE IMPACT</Text>
                <View style={styles.pillRow}>
                  {BUG_SEVERITIES.map((sev) => {
                    const active = bugSeverity === sev.id;
                    return (
                      <Pressable
                        key={sev.id}
                        onPress={() => setBugSeverity(sev.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.chipBtn, active && styles.chipBtnActive]}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextActive]}
                        >
                          {sev.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.splitHalf}>
                <Text style={styles.fieldLabel}>PHONE / OS (OPTIONAL)</Text>
                <TextInput
                  value={deviceInfo}
                  onChangeText={setDeviceInfo}
                  placeholder="e.g. Galaxy S24 / Android 15 or iPhone 16 Safari"
                  placeholderTextColor={drekiColors.smoke}
                  accessibilityLabel="Device and OS"
                  style={styles.textInput}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>SHORT SUMMARY</Text>
              <TextInput
                value={bugTitle}
                onChangeText={setBugTitle}
                placeholder="e.g. Copper fittings parsed as qty 1 instead of 2"
                placeholderTextColor={drekiColors.smoke}
                accessibilityLabel="Bug short summary"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>WHAT HAPPENED? (PLAIN ENGLISH) *</Text>
              <TextInput
                value={bugDetails}
                onChangeText={setBugDetails}
                multiline
                placeholder="Tell us what you tapped or spoke, and what you expected to see..."
                placeholderTextColor={drekiColors.smoke}
                accessibilityLabel="Bug details"
                style={styles.textArea}
              />
            </View>
          </View>
        ) : null}

        {/* TAB B: FEATURE REQUEST */}
        {activeTab === 'feature' ? (
          <View style={styles.tabBody}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>QUICK TRADE WISHES</Text>
              <View style={styles.pillRow}>
                {FEATURE_WISH_CHIPS.map((wish) => {
                  const active = selectedWish === wish;
                  return (
                    <Pressable
                      key={wish}
                      onPress={() => handleSelectWish(wish)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.chipBtn, active && styles.chipBtnActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {wish}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>FEATURE TITLE *</Text>
              <TextInput
                value={featureTitle}
                onChangeText={setFeatureTitle}
                placeholder="e.g. Quick Estimate-to-Invoice switch"
                placeholderTextColor={drekiColors.smoke}
                accessibilityLabel="Feature title"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                WHEN I&apos;M IN THE TRUCK OR ON SITE, I WISH WORKVOICE COULD...
              </Text>
              <TextInput
                value={featureDetails}
                onChangeText={setFeatureDetails}
                multiline
                placeholder="Tell us how this saves time on your actual route..."
                placeholderTextColor={drekiColors.smoke}
                accessibilityLabel="Feature details"
                style={styles.textArea}
              />
            </View>
          </View>
        ) : null}

        {/* TAB C: INTEGRATION VOTE */}
        {activeTab === 'integration' ? (
          <View style={styles.tabBody}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                VOTE FOR THE INTEGRATIONS YOU ACTUALLY USE (MULTI-SELECT)
              </Text>
              <View style={styles.integrationsGrid}>
                {INTEGRATION_OPTIONS.map((opt) => {
                  const selected = selectedIntegrations.includes(opt.id);
                  const count = Number(liveVotes[opt.id] ?? 0);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleIntegration(opt.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      style={[
                        styles.integrationCard,
                        selected && styles.integrationCardSelected,
                      ]}
                    >
                      <View style={styles.integrationTopRow}>
                        <View style={styles.integrationTitleWrap}>
                          <View
                            style={[
                              styles.miniCheck,
                              selected && styles.miniCheckSelected,
                            ]}
                          >
                            {selected ? (
                              <Check
                                size={12}
                                color={drekiColors.obsidian}
                                strokeWidth={2.5}
                              />
                            ) : null}
                          </View>
                          <Text style={styles.integrationLabel}>{opt.label}</Text>
                        </View>

                        <View style={styles.integrationRightMeta}>
                          {opt.isDrekiNative ? (
                            <View style={styles.drekiNativeTag}>
                              <Text style={styles.drekiNativeTagText}>
                                DREKI NATIVE
                              </Text>
                            </View>
                          ) : null}
                          <View style={styles.voteCountBadge}>
                            <Text style={styles.voteCountText}>
                              {count} {count === 1 ? 'vote' : 'votes'}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <Text style={styles.integrationDesc}>{opt.description}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                OTHER SOFTWARE OR WORKFLOW NOTE (OPTIONAL)
              </Text>
              <TextInput
                value={integrationNote}
                onChangeText={setIntegrationNote}
                placeholder="e.g. ServiceTitan export, Xactimate, Fergusons pricebook..."
                placeholderTextColor={drekiColors.smoke}
                accessibilityLabel="Other software or workflow note"
                style={styles.textInput}
              />
            </View>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {successInfo ? (
          <View style={styles.successBanner}>
            <CheckCircle2
              size={18}
              color={drekiColors.victoryGreenLight}
              strokeWidth={2}
            />
            <Text style={styles.successText}>{successInfo.message}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => void handleSubmit()}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Submit field feedback"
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
              <Send size={16} color={drekiColors.obsidian} strokeWidth={2.2} />
              <Text style={styles.submitBtnText}>
                {activeTab === 'bug'
                  ? 'LOG BUG REPORT'
                  : activeTab === 'feature'
                    ? 'SUBMIT FEATURE REQUEST'
                    : 'CAST INTEGRATION VOTES'}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 14,
  },
  sectionHeaderText: {
    flex: 1,
    minWidth: 260,
    gap: 6,
  },
  sectionTitle: {
    fontFamily: drekiFonts.cinzelRegular,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: 0.4,
    color: drekiColors.ivory,
  },
  progressPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold,
  },
  progressPillUnlocked: {
    backgroundColor: drekiColors.victoryGreen15,
    borderColor: drekiColors.victoryGreen,
  },
  progressPillText: {
    fontFamily: drekiFonts.monoBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    color: drekiColors.dragonGoldLight,
    fontVariant: ['tabular-nums'],
  },
  progressPillTextUnlocked: {
    color: drekiColors.victoryGreenLight,
  },
  consoleCard: {
    padding: 22,
    gap: 18,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: drekiColors.hairline,
    paddingBottom: 14,
  },
  tabBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabBtnActive: {
    backgroundColor: drekiColors.dragonGold16,
    borderColor: drekiColors.dragonGold,
  },
  tabText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 14,
    color: drekiColors.smokeLight,
  },
  tabTextActive: {
    color: drekiColors.dragonGoldLight,
  },
  emailBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 12,
  },
  emailCol: {
    flex: 1,
    minWidth: 240,
    gap: 8,
  },
  needSignupBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  needSignupText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.dragonGoldLight,
  },
  tabBody: {
    gap: 16,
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
  chipBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnActive: {
    backgroundColor: drekiColors.dragonGold16,
    borderColor: drekiColors.dragonGold,
  },
  chipText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    color: drekiColors.smokeLight,
  },
  chipTextActive: {
    color: drekiColors.dragonGoldLight,
    fontFamily: drekiFonts.interSemiBold,
  },
  splitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  splitHalf: {
    flex: 1,
    minWidth: 240,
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
  textArea: {
    minHeight: 100,
    borderRadius: 8,
    backgroundColor: drekiColors.inputBg,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: drekiFonts.interRegular,
    fontSize: 16,
    lineHeight: 22,
    color: drekiColors.ivory,
    textAlignVertical: 'top',
  },
  integrationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  integrationCard: {
    flexGrow: 1,
    flexBasis: 280,
    backgroundColor: drekiColors.inputBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    padding: 14,
    gap: 6,
  },
  integrationCardSelected: {
    backgroundColor: drekiColors.dragonGold10,
    borderColor: drekiColors.dragonGold,
  },
  integrationTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  integrationTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  miniCheck: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCheckSelected: {
    backgroundColor: drekiColors.dragonGoldLight,
    borderColor: drekiColors.dragonGoldLight,
  },
  integrationLabel: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: drekiColors.ivory,
  },
  integrationRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  drekiNativeTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: drekiColors.dragonGold16,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold,
  },
  drekiNativeTagText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 9,
    lineHeight: 13,
    letterSpacing: 0.7,
    color: drekiColors.dragonGoldLight,
  },
  voteCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  voteCountText: {
    fontFamily: drekiFonts.monoMedium,
    fontSize: 11,
    color: drekiColors.smokeLight,
    fontVariant: ['tabular-nums'],
  },
  integrationDesc: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.smokeLight,
    paddingLeft: 26,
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: drekiColors.victoryGreen15,
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen35,
  },
  successText: {
    flex: 1,
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.ivory,
  },
  submitBtn: {
    minHeight: 52,
    borderRadius: 8,
    backgroundColor: drekiColors.emberOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 20,
    alignSelf: 'flex-start',
  },
  submitBtnPressed: {
    backgroundColor: drekiColors.emberOrangeHover,
    opacity: 0.94,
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
});

export default FieldFeedbackConsole;
