import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { TabletSmartphone } from 'lucide-react-native';

import { drekiColors, drekiFonts } from '../../constants/drekiBrand';
import { shouldAutoOpenIosInstall } from '../../lib/iosPwa';
import {
  fetchBetaPublicSummary,
  loadSavedBetaSession,
  normalizeEmail,
  saveBetaSession,
  type BetaLocalSession,
  type BetaPublicSummary,
  type FieldFeedbackResponse,
} from '../../lib/betaApi';
import { BetaSignupCard } from './BetaSignupCard';
import { DrekiForgeFooter } from './DrekiForgeFooter';
import { FieldFeedbackConsole } from './FieldFeedbackConsole';
import { HeroTicketDemo } from './HeroTicketDemo';
import { HexBackground } from './HexBackground';
import { IosInstallModal } from './IosInstallModal';
import { TrenchRealitySection } from './TrenchRealitySection';

export interface WorkVoiceLandingPageProps {
  onOpenWebCab: () => void;
}

export function WorkVoiceLandingPage({ onOpenWebCab }: WorkVoiceLandingPageProps) {
  const { width } = useWindowDimensions();
  const isCompactNav = width < 760;

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const sectionOffsets = useRef<{ demo: number; signup: number; feedback: number }>({
    demo: 0,
    signup: 0,
    feedback: 0,
  });

  const [session, setSession] = useState<BetaLocalSession | null>(null);
  const [summary, setSummary] = useState<BetaPublicSummary | null>(null);
  const [iosInstallOpen, setIosInstallOpen] = useState<boolean>(() =>
    Platform.OS === 'web' ? shouldAutoOpenIosInstall() : false
  );

  useEffect(() => {
    if (Platform.OS === 'web' && shouldAutoOpenIosInstall()) {
      setIosInstallOpen(true);
    }
  }, []);

  const handleCloseIosInstall = useCallback(() => {
    setIosInstallOpen(false);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('install')) {
          url.searchParams.delete('install');
          window.history.replaceState(
            {},
            '',
            `${url.pathname}${url.search}${url.hash}`
          );
        }
      } catch {
        // Ignore history restriction
      }
    }
  }, []);

  const refreshSummary = useCallback(async () => {
    const next = await fetchBetaPublicSummary();
    if (next.ok) {
      setSummary(next);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      const [saved, pub] = await Promise.all([
        loadSavedBetaSession(),
        fetchBetaPublicSummary(),
      ]);
      if (!mounted) return;
      if (saved) setSession(saved);
      if (pub.ok) setSummary(pub);
    }
    void init();
    return () => {
      mounted = false;
    };
  }, []);

  const scrollToSection = useCallback((key: 'demo' | 'signup' | 'feedback') => {
    const targetY = Math.max(0, (sectionOffsets.current[key] ?? 0) - 18);
    scrollRef.current?.scrollTo({ y: targetY, animated: true });
  }, []);

  const handleSignupSuccess = useCallback(
    (nextSession: BetaLocalSession) => {
      setSession(nextSession);
      void refreshSummary();
    },
    [refreshSummary]
  );

  const handleFeedbackSuccess = useCallback(
    (res: FieldFeedbackResponse, submittedEmail: string) => {
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              totalFeedbackCount: prev.totalFeedbackCount + 1,
              integrationVotes: res.integrationVotes,
            }
          : prev
      );

      setSession((prev) => {
        if (
          prev &&
          normalizeEmail(prev.tester.email) === normalizeEmail(submittedEmail)
        ) {
          const updated: BetaLocalSession = {
            ...prev,
            tester: {
              ...prev.tester,
              feedbackCount: res.feedbackCount,
              foundingRewardUnlocked: res.foundingRewardUnlocked,
            },
            savedAt: new Date().toISOString(),
          };
          void saveBetaSession(updated);
          return updated;
        }
        return prev;
      });
    },
    []
  );

  return (
    <View style={styles.root}>
      <HexBackground />

      {/* Sticky Top Navigation Bar */}
      <View style={styles.stickyHeader}>
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => scrollToSection('demo')}
            accessibilityRole="button"
            accessibilityLabel="Scroll to top of WorkVoice"
            style={styles.brandLockup}
          >
            <Image
              source={require('../../assets/dreki-mark.png')}
              style={styles.headerMark}
              accessibilityLabel="Dreki Solutions Dragon Mark"
            />
            <View>
              <Text style={styles.brandTitle}>WORKVOICE</Text>
              <Text style={styles.brandSubtitle}>BY DREKI SOLUTIONS</Text>
            </View>
          </Pressable>

          <View style={styles.navActions}>
            {!isCompactNav ? (
              <>
                <Pressable
                  onPress={() => scrollToSection('demo')}
                  accessibilityRole="button"
                  style={styles.navLinkBtn}
                >
                  <Text style={styles.navLinkText}>Live Demo</Text>
                </Pressable>
                <Pressable
                  onPress={() => scrollToSection('signup')}
                  accessibilityRole="button"
                  style={styles.navLinkBtn}
                >
                  <Text style={styles.navLinkText}>Founding Offer</Text>
                </Pressable>
                <Pressable
                  onPress={() => scrollToSection('feedback')}
                  accessibilityRole="button"
                  style={styles.navLinkBtn}
                >
                  <Text style={styles.navLinkText}>Feedback</Text>
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={onOpenWebCab}
              accessibilityRole="button"
              accessibilityLabel="Open Live Web Truck-Cab"
              style={({ pressed }) => [
                styles.webCabBtn,
                pressed && styles.webCabBtnPressed,
              ]}
            >
              <TabletSmartphone
                size={15}
                color={drekiColors.dragonGoldLight}
                strokeWidth={1.75}
              />
              <Text style={styles.webCabBtnText}>Open Web Cab</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Main Scrollable Landing Canvas */}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.container}>
          <View
            onLayout={(e) => {
              sectionOffsets.current.demo = e.nativeEvent.layout.y;
            }}
          >
            <HeroTicketDemo
              summary={summary}
              onClaimAccess={() => scrollToSection('signup')}
              onLogFeedback={() => scrollToSection('feedback')}
            />
          </View>

          <TrenchRealitySection />

          <View
            onLayout={(e) => {
              sectionOffsets.current.signup = e.nativeEvent.layout.y;
            }}
          >
            <BetaSignupCard
              session={session}
              summary={summary}
              onSignupSuccess={handleSignupSuccess}
              onOpenWebCab={onOpenWebCab}
              onOpenIosInstall={() => setIosInstallOpen(true)}
              onJumpToFeedback={() => scrollToSection('feedback')}
            />
          </View>

          <View
            onLayout={(e) => {
              sectionOffsets.current.feedback = e.nativeEvent.layout.y;
            }}
          >
            <FieldFeedbackConsole
              session={session}
              summary={summary}
              onFeedbackSuccess={handleFeedbackSuccess}
              onJumpToOffer={() => scrollToSection('signup')}
            />
          </View>

          <DrekiForgeFooter session={session} />
        </View>
      </ScrollView>

      <IosInstallModal
        visible={iosInstallOpen}
        onClose={handleCloseIosInstall}
        onOpenWebCab={onOpenWebCab}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: drekiColors.obsidian,
  },
  stickyHeader: {
    zIndex: 20,
    backgroundColor: 'rgba(20, 20, 20, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: drekiColors.dragonGold22,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px)',
        } as object)
      : {}),
  },
  headerInner: {
    width: '100%',
    maxWidth: 1160,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerMark: {
    width: 36,
    height: 36,
    borderRadius: 6,
  },
  brandTitle: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 17,
    lineHeight: 20,
    letterSpacing: 1.2,
    color: drekiColors.ivory,
  },
  brandSubtitle: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1.3,
    color: drekiColors.dragonGoldLight,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navLinkBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  navLinkText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    color: drekiColors.ivory,
  },
  webCabBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  webCabBtnPressed: {
    backgroundColor: drekiColors.dragonGold25,
  },
  webCabBtnText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: drekiColors.dragonGoldLight,
  },
  scroll: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 48,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 1160,
    gap: 64,
  },
});

export default WorkVoiceLandingPage;
