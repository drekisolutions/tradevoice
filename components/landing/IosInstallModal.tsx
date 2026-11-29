import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  PlusSquare,
  Share,
  TabletSmartphone,
  X,
} from 'lucide-react-native';

import {
  drekiCardStyles,
  drekiColors,
  drekiFonts,
  drekiTypography,
} from '../../constants/drekiBrand';
import {
  IOS_INSTALL_CANONICAL_URL,
  detectIosWebEnvironment,
  type IosWebEnvironment,
} from '../../lib/iosPwa';

export interface IosInstallModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenWebCab: () => void;
}

export function IosInstallModal({
  visible,
  onClose,
  onOpenWebCab,
}: IosInstallModalProps) {
  const [env, setEnv] = useState<IosWebEnvironment>('desktop');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!visible) {
      setCopied(false);
      return;
    }
    if (Platform.OS === 'web') {
      setEnv(detectIosWebEnvironment());
    }
  }, [visible]);

  const handleCopyLink = async () => {
    try {
      await Clipboard.setStringAsync(IOS_INSTALL_CANONICAL_URL);
      setCopied(true);
      return;
    } catch {
      // Fallback to navigator.clipboard on restricted webviews
    }
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      try {
        await navigator.clipboard.writeText(IOS_INSTALL_CANONICAL_URL);
        setCopied(true);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  const handlePreviewWebCab = () => {
    onClose();
    onOpenWebCab();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.backdropDismiss}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close iPhone install guide"
        />

        <View style={[drekiCardStyles.goldTopCard, styles.dialogCard]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <View style={styles.kickerRow}>
                <TabletSmartphone
                  size={15}
                  color={drekiColors.dragonGoldLight}
                  strokeWidth={2}
                />
                <Text style={drekiTypography.kicker}>
                  iPHONE &amp; iPAD HOME SCREEN APP
                </Text>
              </View>
              <Text accessibilityRole="header" style={styles.title}>
                Install WorkVoice on iPhone
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close modal"
              style={styles.closeBtn}
            >
              <X size={18} color={drekiColors.smokeLight} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.leadText}>
              Apple blocks file downloads outside the App Store — add WorkVoice
              directly to your iPhone Home Screen in 2 taps for the full-screen
              app (no browser bars):
            </Text>

            {env === 'ios_non_safari' ? (
              <View style={styles.safariAlertBox}>
                <View style={styles.safariAlertHeader}>
                  <AlertTriangle
                    size={18}
                    color={drekiColors.dragonGoldLight}
                    strokeWidth={2}
                  />
                  <Text style={styles.safariAlertTitle}>
                    Open this link in Safari first (Apple only allows Home
                    Screen app installs from Safari)
                  </Text>
                </View>

                <Pressable
                  onPress={() => void handleCopyLink()}
                  accessibilityRole="button"
                  accessibilityLabel="Copy Link for Safari"
                  style={({ pressed }) => [
                    styles.copyBtn,
                    copied && styles.copyBtnDone,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {copied ? (
                    <>
                      <CheckCircle2
                        size={16}
                        color={drekiColors.victoryGreenLight}
                        strokeWidth={2.2}
                      />
                      <Text style={styles.copyBtnDoneText}>
                        Copied! Paste {IOS_INSTALL_CANONICAL_URL} into Safari
                      </Text>
                    </>
                  ) : (
                    <>
                      <Copy
                        size={16}
                        color={drekiColors.obsidian}
                        strokeWidth={2.2}
                      />
                      <Text style={styles.copyBtnText}>
                        Copy Link for Safari
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : null}

            {env === 'desktop' ? (
              <View style={styles.desktopQrBox}>
                <View style={styles.qrFrame}>
                  <Image
                    source={require('../../assets/qr-ios-install.png')}
                    style={styles.qrImage}
                    accessibilityLabel="QR code to open WorkVoice iPhone install guide in Safari"
                  />
                </View>
                <View style={styles.desktopQrTextCol}>
                  <Text style={styles.desktopQrHeading}>
                    Scan with your iPhone Camera
                  </Text>
                  <Text style={styles.desktopQrBody}>
                    Opens WorkVoice straight in iPhone Safari with this install
                    sheet ready to go.
                  </Text>
                  <Pressable
                    onPress={() => void handleCopyLink()}
                    accessibilityRole="button"
                    accessibilityLabel="Copy iPhone install link"
                    style={styles.inlineCopyBtn}
                  >
                    {copied ? (
                      <>
                        <CheckCircle2
                          size={14}
                          color={drekiColors.victoryGreenLight}
                          strokeWidth={2}
                        />
                        <Text style={styles.inlineCopyDoneText}>
                          Copied {IOS_INSTALL_CANONICAL_URL}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Copy
                          size={14}
                          color={drekiColors.dragonGoldLight}
                          strokeWidth={2}
                        />
                        <Text style={styles.inlineCopyText}>
                          Copy iPhone Link
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View style={styles.stepsContainer}>
              <View style={styles.stepRow}>
                <View style={styles.stepIconBadge}>
                  <Share
                    size={18}
                    color={drekiColors.dragonGoldLight}
                    strokeWidth={2}
                  />
                </View>
                <View style={styles.stepTextCol}>
                  <Text style={styles.stepTitle}>1. Tap Share in Safari</Text>
                  <Text style={styles.stepDesc}>
                    Tap the{' '}
                    <Text style={styles.boldInline}>Share</Text> icon in
                    Safari&apos;s bottom or top toolbar.
                  </Text>
                </View>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepIconBadge}>
                  <PlusSquare
                    size={18}
                    color={drekiColors.dragonGoldLight}
                    strokeWidth={2}
                  />
                </View>
                <View style={styles.stepTextCol}>
                  <Text style={styles.stepTitle}>
                    2. Add to Home Screen
                  </Text>
                  <Text style={styles.stepDesc}>
                    Scroll down and tap{' '}
                    <Text style={styles.boldInline}>
                      &ldquo;Add to Home Screen&rdquo;
                    </Text>
                    , then tap <Text style={styles.boldInline}>&ldquo;Add&rdquo;</Text>.
                  </Text>
                </View>
              </View>

              <View style={styles.stepRow}>
                <View style={[styles.stepIconBadge, styles.stepIconSuccess]}>
                  <CheckCircle2
                    size={18}
                    color={drekiColors.victoryGreenLight}
                    strokeWidth={2}
                  />
                </View>
                <View style={styles.stepTextCol}>
                  <Text style={styles.stepTitle}>
                    3. Launch Full-Screen from Home Screen
                  </Text>
                  <Text style={styles.stepDesc}>
                    Launch <Text style={styles.boldInline}>WorkVoice</Text> from
                    your iPhone Home Screen — opens full-screen as a standalone
                    app (with no landing page or return banners), plus
                    you&apos;re on the Wave 1 native Apple TestFlight list.
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.footerActionRow}>
              <Pressable
                onPress={handlePreviewWebCab}
                accessibilityRole="button"
                accessibilityLabel="Or preview interactive Web Cab in browser"
                style={styles.secondaryPreviewLink}
              >
                <Text style={styles.secondaryPreviewText}>
                  Or preview interactive Web Cab in browser
                </Text>
                <ArrowRight
                  size={14}
                  color={drekiColors.smokeLight}
                  strokeWidth={2}
                />
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.80)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  backdropDismiss: {
    ...StyleSheet.absoluteFill,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    backgroundColor: drekiColors.charcoal,
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextWrap: {
    flex: 1,
    gap: 6,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: drekiFonts.cinzelBold,
    fontSize: 22,
    lineHeight: 28,
    color: drekiColors.ivory,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: drekiColors.obsidian,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 16,
    paddingBottom: 4,
  },
  leadText: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 14,
    lineHeight: 21,
    color: drekiColors.ivory,
  },
  safariAlertBox: {
    backgroundColor: drekiColors.dragonGold16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: drekiColors.dragonGold,
    padding: 14,
    gap: 12,
  },
  safariAlertHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  safariAlertTitle: {
    flex: 1,
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: drekiColors.dragonGoldLight,
  },
  copyBtn: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: drekiColors.dragonGoldLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  copyBtnDone: {
    backgroundColor: drekiColors.victoryGreen15,
    borderWidth: 1,
    borderColor: drekiColors.victoryGreen,
  },
  btnPressed: {
    opacity: 0.9,
  },
  copyBtnText: {
    fontFamily: drekiFonts.interBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: drekiColors.obsidian,
  },
  copyBtnDoneText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 13,
    color: drekiColors.victoryGreenLight,
  },
  desktopQrBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 16,
    padding: 14,
    borderRadius: 8,
    backgroundColor: drekiColors.obsidian,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
  },
  qrFrame: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: drekiColors.obsidian,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
  },
  qrImage: {
    width: 128,
    height: 128,
    borderRadius: 4,
  },
  desktopQrTextCol: {
    flex: 1,
    minWidth: 190,
    gap: 6,
  },
  desktopQrHeading: {
    fontFamily: drekiFonts.interBold,
    fontSize: 14,
    lineHeight: 20,
    color: drekiColors.dragonGoldLight,
  },
  desktopQrBody: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.smokeLight,
  },
  inlineCopyBtn: {
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: drekiColors.charcoal,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  inlineCopyText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 12,
    color: drekiColors.dragonGoldLight,
  },
  inlineCopyDoneText: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 12,
    color: drekiColors.victoryGreenLight,
  },
  stepsContainer: {
    gap: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: drekiColors.obsidian,
    borderWidth: 1,
    borderColor: drekiColors.hairline,
  },
  stepIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: drekiColors.dragonGold10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconSuccess: {
    backgroundColor: drekiColors.victoryGreen15,
    borderColor: drekiColors.victoryGreen35,
  },
  stepTextCol: {
    flex: 1,
    gap: 3,
  },
  stepTitle: {
    fontFamily: drekiFonts.interBold,
    fontSize: 14,
    lineHeight: 19,
    color: drekiColors.ivory,
  },
  stepDesc: {
    fontFamily: drekiFonts.interRegular,
    fontSize: 13,
    lineHeight: 19,
    color: drekiColors.smokeLight,
  },
  boldInline: {
    fontFamily: drekiFonts.interSemiBold,
    color: drekiColors.ivory,
  },
  footerActionRow: {
    borderTopWidth: 1,
    borderTopColor: drekiColors.hairline,
    paddingTop: 10,
    alignItems: 'center',
  },
  secondaryPreviewLink: {
    minHeight: 40,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  secondaryPreviewText: {
    fontFamily: drekiFonts.interMedium,
    fontSize: 13,
    color: drekiColors.smokeLight,
  },
});

export default IosInstallModal;
