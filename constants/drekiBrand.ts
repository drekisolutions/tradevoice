import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Dreki Solutions Brand Kit — WorkVoice Web & Direct Launch Design Tokens
 * Strict 80% Dark-and-Gold discipline: Obsidian (#141414) + Charcoal (#181818) + Dragon Gold (#9B7B3F).
 */
export const drekiColors = {
  // Primary Canvas & Surfaces
  obsidian: '#141414',
  charcoal: '#181818',
  charcoalElevated: '#202020',
  inputBg: '#121212',

  // Dominant Accent — Dragon Gold
  dragonGold: '#9B7B3F',
  dragonGoldLight: '#C4A05A', // >5.5:1 AA contrast on #141414 & #181818
  dragonGold10: 'rgba(155, 123, 63, 0.10)',
  dragonGold16: 'rgba(155, 123, 63, 0.16)',
  dragonGold22: 'rgba(155, 123, 63, 0.22)',
  dragonGold25: 'rgba(155, 123, 63, 0.25)',
  dragonGold50: 'rgba(155, 123, 63, 0.50)',

  // Functional Secondary Accents (used strictly for purpose)
  emberOrange: '#D4762C',
  emberOrangeHover: '#E08238',
  emberOrange12: 'rgba(212, 118, 44, 0.12)',
  emberOrange25: 'rgba(212, 118, 44, 0.25)',

  victoryGreen: '#2D7A4F',
  victoryGreenLight: '#4ADE80',
  victoryGreen15: 'rgba(45, 122, 79, 0.15)',
  victoryGreen35: 'rgba(45, 122, 79, 0.35)',

  steelBlue: '#3A6B8C',
  steelBlueLight: '#7CB3D6',
  steelBlue15: 'rgba(58, 107, 140, 0.15)',
  steelBlue35: 'rgba(58, 107, 140, 0.35)',

  crimson: '#DC2626',
  crimsonLight: '#F87171',
  crimson15: 'rgba(220, 38, 38, 0.15)',

  // Text & Neutrals
  ivory: '#E8E8E8',
  smokeLight: '#A3A3A3',
  smoke: '#6B6B6B',
  hairline: 'rgba(232, 232, 232, 0.08)',

  // Ticket Paper Preview inside Hero Demo
  ticketPaper: '#FAF7F0',
  ticketInk: '#181614',
  ticketMuted: '#57534E',
  ticketRule: '#D6D1C7',
} as const;

export const drekiFonts = {
  cinzelRegular: 'Cinzel_400Regular',
  cinzelBold: 'Cinzel_700Bold',
  interRegular: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemiBold: 'Inter_600SemiBold',
  interBold: 'Inter_700Bold',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const drekiCardStyles: {
  goldTopCard: ViewStyle;
  forgeLeftCard: ViewStyle;
} = {
  goldTopCard: {
    backgroundColor: drekiColors.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
    borderTopWidth: 3,
    borderTopColor: drekiColors.dragonGold,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.42)',
        } as ViewStyle)
      : {}),
  },
  forgeLeftCard: {
    backgroundColor: drekiColors.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: drekiColors.dragonGold22,
    borderLeftWidth: 3,
    borderLeftColor: drekiColors.dragonGold,
  },
};

export const drekiTypography: {
  kicker: TextStyle;
  buttonLabel: TextStyle;
} = {
  kicker: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: drekiColors.dragonGoldLight,
  },
  buttonLabel: {
    fontFamily: drekiFonts.interSemiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
};

export const WORKVOICE_LINKS = {
  apkRelativePath: '/downloads/WorkVoice-v1.0.1.apk',
  apkAbsoluteUrl: 'https://workvoice.dreki-solutions.ai/downloads/WorkVoice-v1.0.1.apk',
  roofbidUrl: 'https://roofbid.dreki-solutions.ai',
  supportEmail: 'dreki.solutions@gmail.com',
} as const;
