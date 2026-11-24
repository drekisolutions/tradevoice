import { Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * TradeVoice — 3-Layer Industrial Design Token System
 * Layer 1: primitives (raw calibrated color, type, spacing, radii)
 * Layer 2: semantic (light/daylight truck-cab & dark/glare-shield themes)
 * Layer 3: components (button, card, input, invoicePaper, micBeacon, statusStamp)
 *
 * Anti-Slop Mandate:
 * - Zero #0F172A Tailwind slate, zero #6366F1/#8B5CF6 purple-indigo clichés.
 * - All contrast pairs verified against WCAG 2.1 AA/AAA.
 * - Gloved-thumb ergonomics: >=56dp primary actions, >=48dp compact targets.
 */

export type ThemeMode = 'light' | 'dark';

export type InvoiceStatusKey = 'draft' | 'sent' | 'paid' | 'overdue';

export type LineItemCategoryKey = 'labor' | 'parts' | 'fee';

// ============================================================================
// LAYER 1: PRIMITIVES
// ============================================================================

export const primitives = {
  colors: {
    // Warm Forged Charcoal & Steel Neutrals (Light + Dark foundations)
    forgedCarbon: '#141210',
    castIronInk: '#181614',
    cabCharcoal: '#1C1917',
    gunmetalCard: '#262321',
    brushedSteel: '#302C28',
    slateStone: '#44403C',
    mutedStone: '#57534E',
    weatheredZinc: '#78716C',
    brushedZinc: '#A8A29E',
    heavySteel: '#C2BBB0',
    galvanizedSteel: '#D6D1C7',
    ticketRule: '#E7E2D8',
    cabConcrete: '#F5F3EE',
    workOrderCream: '#FAF7F0',
    chalkWhite: '#FAF8F5',
    pureWhite: '#FFFFFF',

    // Safety Signal Orange Spectrum (Primary Industrial Brand Accent)
    safetyOrangeDeep: '#C2410C', // 5.18:1 on White (WCAG AA normal text)
    safetySignalOrange: '#EA580C', // 3.56:1 on White (WCAG AA large text & UI)
    highVisOrange: '#F97316', // 6.44:1 w/ Cast-Iron Ink; 6.24:1 on Cab Charcoal
    signalOrangeLight: '#FB923C', // 7.73:1 on Cab Charcoal (WCAG AAA)
    orangeWashLight: '#FFF7ED',
    orangeBorderLight: '#FDBA74',
    orangeWashDark: '#2C1E16',
    orangeBorderDark: '#9A3412',

    // Semantic Status Stamps (Never color-only; always paired with icons/labels)
    paidGreen: '#15803D', // 5.02:1 on White, 4.69:1 on Cream
    paidGreenBgLight: '#DCFCE7',
    paidGreenLight: '#4ADE80', // 10.04:1 on Cab Charcoal
    paidGreenBgDark: '#14291D',

    pendingBrass: '#B45309', // 5.02:1 on White
    pendingBrassBgLight: '#FEF3C7',
    pendingBrassLight: '#FBBF24', // 10.48:1 on Cab Charcoal
    pendingBrassBgDark: '#2A2111',

    overdueCrimson: '#B91C1C', // 6.47:1 on White
    overdueCrimsonBgLight: '#FEE2E2',
    overdueCrimsonLight: '#F87171', // 6.32:1 on Cab Charcoal
    overdueCrimsonBgDark: '#2D1515',

    blueprintBlue: '#0369A1', // 5.93:1 on White
    blueprintBlueBgLight: '#E0F2FE',
    blueprintBlueLight: '#38BDF8', // 8.16:1 on Cab Charcoal
    blueprintBlueBgDark: '#122533',
  },

  space: {
    none: 0,
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    '2xl': 32,
    '3xl': 48,
    '4xl': 64,
  },

  radii: {
    none: 0,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    full: 9999,
  },

  borderWidth: {
    hairline: 1,
    structural: 1.5,
    heavy: 2,
    stamp: 1.5,
  },

  fonts: {
    displayBold: 'BarlowCondensed_700Bold',
    displayExtraBold: 'BarlowCondensed_800ExtraBold',
    sansRegular: 'Barlow_400Regular',
    sansMedium: 'Barlow_500Medium',
    sansSemiBold: 'Barlow_600SemiBold',
    sansBold: 'Barlow_700Bold',
    monoMedium: 'JetBrainsMono_500Medium',
    monoBold: 'JetBrainsMono_700Bold',
  },
} as const;

// ============================================================================
// TYPOGRAPHY SCALE & LAYOUT METRICS
// ============================================================================

export const fonts = primitives.fonts;
export const spacing = primitives.space;
export const radii = primitives.radii;

export const hitTargets = {
  minCompact: 48,
  primaryButton: 56,
  listRowMinHeight: 64,
  voiceMicDiameter: 96,
  voiceRingDiameter: 120,
  minTargetGap: 8,
  defaultHitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const iconSizes = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 26,
  xl: 36,
  strokeWidth: 2,
} as const;

export const motion = {
  instant: 80,
  fast: 150,
  normal: 220,
  slow: 300,
  micPulseCycle: 1200,
  pressScale: 0.96,
  micPressScale: 0.94,
} as const;

export const layout = {
  screenPaddingX: primitives.space.lg,
  tabletPaddingX: primitives.space.xl,
  maxContentWidth: 640,
  tabBarHeight: 68,
} as const;

export const typography: Record<
  | 'displayHero'
  | 'screenTitle'
  | 'sectionTitle'
  | 'cardTitle'
  | 'bodyLarge'
  | 'body'
  | 'label'
  | 'caption'
  | 'monoTotal'
  | 'monoFigure'
  | 'monoBadge',
  TextStyle
> = {
  displayHero: {
    fontFamily: primitives.fonts.displayExtraBold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  screenTitle: {
    fontFamily: primitives.fonts.displayBold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  sectionTitle: {
    fontFamily: primitives.fonts.displayBold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontFamily: primitives.fonts.sansBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyLarge: {
    fontFamily: primitives.fonts.sansMedium,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  body: {
    fontFamily: primitives.fonts.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  label: {
    fontFamily: primitives.fonts.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  caption: {
    fontFamily: primitives.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  monoTotal: {
    fontFamily: primitives.fonts.monoBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  monoFigure: {
    fontFamily: primitives.fonts.monoBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0,
    fontVariant: ['tabular-nums'],
  },
  monoBadge: {
    fontFamily: primitives.fonts.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
};

// ============================================================================
// SHADOWS (Tactile Hardware Elevation — Zero Neon Glows)
// ============================================================================

export const shadows: Record<'none' | 'card' | 'paper' | 'dock' | 'beacon', ViewStyle> = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  card: Platform.select<ViewStyle>({
    android: { elevation: 2 },
    default: {
      shadowColor: primitives.colors.forgedCarbon,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
    },
  }),
  paper: Platform.select<ViewStyle>({
    android: { elevation: 4 },
    default: {
      shadowColor: primitives.colors.forgedCarbon,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.14,
      shadowRadius: 8,
    },
  }),
  dock: Platform.select<ViewStyle>({
    android: { elevation: 8 },
    default: {
      shadowColor: primitives.colors.forgedCarbon,
      shadowOffset: { width: 0, height: -3 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
    },
  }),
  beacon: Platform.select<ViewStyle>({
    android: { elevation: 6 },
    default: {
      shadowColor: primitives.colors.forgedCarbon,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.24,
      shadowRadius: 10,
    },
  }),
};

// ============================================================================
// LAYER 2: SEMANTIC TOKENS (Light Daylight Cab vs Dark Glare-Shield)
// ============================================================================

export interface SemanticPalette {
  mode: ThemeMode;
  bgCanvas: string;
  bgSurface: string;
  bgSurfaceElevated: string;
  bgInvoicePaper: string;
  bgCabHeader: string;
  bgInput: string;
  bgAccentWash: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnAccent: string;
  textOnCabHeader: string;
  textAccentLink: string;

  accentPrimary: string;
  accentPressed: string;
  accentRing: string;
  accentBorder: string;

  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;
  borderFocus: string;

  status: Record<
    InvoiceStatusKey,
    {
      text: string;
      bg: string;
      border: string;
    }
  >;

  lineItemCategory: Record<
    LineItemCategoryKey,
    {
      text: string;
      bg: string;
      border: string;
    }
  >;

  destructive: string;
  destructiveBg: string;
  whatsappGreen: string;
  scrimModal: string;
  ripple: string;
}

export const semantic: Record<ThemeMode, SemanticPalette> = {
  light: {
    mode: 'light',
    bgCanvas: primitives.colors.cabConcrete,
    bgSurface: primitives.colors.pureWhite,
    bgSurfaceElevated: primitives.colors.workOrderCream,
    bgInvoicePaper: primitives.colors.workOrderCream,
    bgCabHeader: primitives.colors.cabCharcoal,
    bgInput: primitives.colors.pureWhite,
    bgAccentWash: primitives.colors.orangeWashLight,

    textPrimary: primitives.colors.castIronInk,
    textSecondary: primitives.colors.slateStone,
    textMuted: primitives.colors.mutedStone,
    textOnAccent: primitives.colors.pureWhite,
    textOnCabHeader: primitives.colors.chalkWhite,
    textAccentLink: primitives.colors.safetyOrangeDeep,

    accentPrimary: primitives.colors.safetySignalOrange,
    accentPressed: primitives.colors.safetyOrangeDeep,
    accentRing: primitives.colors.highVisOrange,
    accentBorder: primitives.colors.orangeBorderLight,

    borderSubtle: primitives.colors.ticketRule,
    borderDefault: primitives.colors.galvanizedSteel,
    borderStrong: primitives.colors.heavySteel,
    borderFocus: primitives.colors.safetyOrangeDeep,

    status: {
      draft: {
        text: primitives.colors.blueprintBlue,
        bg: primitives.colors.blueprintBlueBgLight,
        border: primitives.colors.blueprintBlue,
      },
      sent: {
        text: primitives.colors.pendingBrass,
        bg: primitives.colors.pendingBrassBgLight,
        border: primitives.colors.pendingBrass,
      },
      paid: {
        text: primitives.colors.paidGreen,
        bg: primitives.colors.paidGreenBgLight,
        border: primitives.colors.paidGreen,
      },
      overdue: {
        text: primitives.colors.overdueCrimson,
        bg: primitives.colors.overdueCrimsonBgLight,
        border: primitives.colors.overdueCrimson,
      },
    },

    lineItemCategory: {
      labor: {
        text: primitives.colors.safetyOrangeDeep,
        bg: primitives.colors.orangeWashLight,
        border: primitives.colors.orangeBorderLight,
      },
      parts: {
        text: primitives.colors.blueprintBlue,
        bg: primitives.colors.blueprintBlueBgLight,
        border: primitives.colors.blueprintBlue,
      },
      fee: {
        text: primitives.colors.slateStone,
        bg: primitives.colors.cabConcrete,
        border: primitives.colors.galvanizedSteel,
      },
    },

    destructive: primitives.colors.overdueCrimson,
    destructiveBg: primitives.colors.overdueCrimsonBgLight,
    whatsappGreen: primitives.colors.paidGreen,
    scrimModal: 'rgba(20, 18, 16, 0.56)',
    ripple: 'rgba(24, 22, 20, 0.10)',
  },

  dark: {
    mode: 'dark',
    bgCanvas: primitives.colors.forgedCarbon,
    bgSurface: primitives.colors.gunmetalCard,
    bgSurfaceElevated: primitives.colors.brushedSteel,
    bgInvoicePaper: primitives.colors.workOrderCream, // Physical ticket stays crisp paper or dark slate-free sheet
    bgCabHeader: primitives.colors.cabCharcoal,
    bgInput: primitives.colors.cabCharcoal,
    bgAccentWash: primitives.colors.orangeWashDark,

    textPrimary: primitives.colors.chalkWhite,
    textSecondary: primitives.colors.galvanizedSteel,
    textMuted: primitives.colors.brushedZinc,
    textOnAccent: primitives.colors.castIronInk, // 6.44:1 on #F97316
    textOnCabHeader: primitives.colors.chalkWhite,
    textAccentLink: primitives.colors.signalOrangeLight,

    accentPrimary: primitives.colors.highVisOrange,
    accentPressed: primitives.colors.safetySignalOrange,
    accentRing: primitives.colors.signalOrangeLight,
    accentBorder: primitives.colors.orangeBorderDark,

    borderSubtle: primitives.colors.brushedSteel,
    borderDefault: primitives.colors.slateStone,
    borderStrong: primitives.colors.weatheredZinc,
    borderFocus: primitives.colors.highVisOrange,

    status: {
      draft: {
        text: primitives.colors.blueprintBlueLight,
        bg: primitives.colors.blueprintBlueBgDark,
        border: primitives.colors.blueprintBlueLight,
      },
      sent: {
        text: primitives.colors.pendingBrassLight,
        bg: primitives.colors.pendingBrassBgDark,
        border: primitives.colors.pendingBrassLight,
      },
      paid: {
        text: primitives.colors.paidGreenLight,
        bg: primitives.colors.paidGreenBgDark,
        border: primitives.colors.paidGreenLight,
      },
      overdue: {
        text: primitives.colors.overdueCrimsonLight,
        bg: primitives.colors.overdueCrimsonBgDark,
        border: primitives.colors.overdueCrimsonLight,
      },
    },

    lineItemCategory: {
      labor: {
        text: primitives.colors.signalOrangeLight,
        bg: primitives.colors.orangeWashDark,
        border: primitives.colors.orangeBorderDark,
      },
      parts: {
        text: primitives.colors.blueprintBlueLight,
        bg: primitives.colors.blueprintBlueBgDark,
        border: primitives.colors.blueprintBlueLight,
      },
      fee: {
        text: primitives.colors.galvanizedSteel,
        bg: primitives.colors.brushedSteel,
        border: primitives.colors.slateStone,
      },
    },

    destructive: primitives.colors.overdueCrimsonLight,
    destructiveBg: primitives.colors.overdueCrimsonBgDark,
    whatsappGreen: primitives.colors.paidGreen,
    scrimModal: 'rgba(10, 9, 8, 0.72)',
    ripple: 'rgba(250, 248, 245, 0.12)',
  },
};

// ============================================================================
// LAYER 3: COMPONENT TOKENS
// ============================================================================

export interface ComponentTokens {
  buttonPrimary: {
    height: number;
    radius: number;
    paddingHorizontal: number;
    bg: string;
    bgPressed: string;
    bgDisabled: string;
    text: string;
    textDisabled: string;
  };
  buttonSecondary: {
    height: number;
    radius: number;
    paddingHorizontal: number;
    bg: string;
    bgPressed: string;
    border: string;
    borderWidth: number;
    text: string;
  };
  buttonDestructive: {
    height: number;
    radius: number;
    bg: string;
    border: string;
    borderWidth: number;
    text: string;
  };
  card: {
    bg: string;
    border: string;
    borderWidth: number;
    radius: number;
    padding: number;
  };
  invoicePaper: {
    bg: string;
    ink: string;
    mutedInk: string;
    rule: string;
    accentInk: string;
    borderWidth: number;
    borderColor: string;
    radius: number;
    padding: number;
  };
  input: {
    height: number;
    radius: number;
    bg: string;
    border: string;
    borderFocus: string;
    borderError: string;
    borderWidth: number;
    text: string;
    placeholder: string;
    paddingHorizontal: number;
  };
  micBeacon: {
    diameter: number;
    outerRingDiameter: number;
    bgIdle: string;
    bgRecording: string;
    bgDisabled: string;
    iconColor: string;
    vuBarActive: string;
    vuBarIdle: string;
    vuBarWidth: number;
    vuBarGap: number;
  };
  statusStamp: {
    radius: number;
    borderWidth: number;
    paddingHorizontal: number;
    paddingVertical: number;
  };
  tabBar: {
    height: number;
    bg: string;
    borderTop: string;
    activeColor: string;
    inactiveColor: string;
  };
}

export function buildComponentTokens(palette: SemanticPalette): ComponentTokens {
  const isLight = palette.mode === 'light';
  return {
    buttonPrimary: {
      height: hitTargets.primaryButton,
      radius: primitives.radii.md,
      paddingHorizontal: primitives.space.xl,
      bg: palette.accentPrimary,
      bgPressed: palette.accentPressed,
      bgDisabled: palette.borderDefault,
      text: palette.textOnAccent,
      textDisabled: palette.textMuted,
    },
    buttonSecondary: {
      height: hitTargets.primaryButton,
      radius: primitives.radii.md,
      paddingHorizontal: primitives.space.lg,
      bg: palette.bgSurface,
      bgPressed: palette.bgSurfaceElevated,
      border: palette.borderStrong,
      borderWidth: primitives.borderWidth.structural,
      text: palette.textPrimary,
    },
    buttonDestructive: {
      height: hitTargets.primaryButton,
      radius: primitives.radii.md,
      bg: palette.destructiveBg,
      border: palette.destructive,
      borderWidth: primitives.borderWidth.structural,
      text: palette.destructive,
    },
    card: {
      bg: palette.bgSurface,
      border: palette.borderDefault,
      borderWidth: primitives.borderWidth.structural,
      radius: primitives.radii.md,
      padding: primitives.space.lg,
    },
    invoicePaper: {
      // Invoice preview intentionally stays crisp work-order cream paper in both modes
      bg: primitives.colors.workOrderCream,
      ink: primitives.colors.castIronInk,
      mutedInk: primitives.colors.mutedStone,
      rule: primitives.colors.galvanizedSteel,
      accentInk: primitives.colors.safetyOrangeDeep,
      borderWidth: primitives.borderWidth.structural,
      borderColor: primitives.colors.heavySteel,
      radius: primitives.radii.sm,
      padding: primitives.space.lg,
    },
    input: {
      height: hitTargets.primaryButton,
      radius: primitives.radii.sm,
      bg: palette.bgInput,
      border: palette.borderDefault,
      borderFocus: palette.borderFocus,
      borderError: palette.destructive,
      borderWidth: primitives.borderWidth.structural,
      text: palette.textPrimary,
      placeholder: palette.textMuted,
      paddingHorizontal: primitives.space.md,
    },
    micBeacon: {
      diameter: hitTargets.voiceMicDiameter,
      outerRingDiameter: hitTargets.voiceRingDiameter,
      bgIdle: primitives.colors.safetySignalOrange,
      bgRecording: primitives.colors.overdueCrimson,
      bgDisabled: palette.borderDefault,
      iconColor: primitives.colors.pureWhite,
      vuBarActive: primitives.colors.highVisOrange,
      vuBarIdle: isLight ? primitives.colors.galvanizedSteel : primitives.colors.slateStone,
      vuBarWidth: 4,
      vuBarGap: 4,
    },
    statusStamp: {
      radius: primitives.radii.xs,
      borderWidth: primitives.borderWidth.stamp,
      paddingHorizontal: primitives.space.sm,
      paddingVertical: primitives.space.xs,
    },
    tabBar: {
      height: layout.tabBarHeight,
      bg: isLight ? primitives.colors.pureWhite : primitives.colors.cabCharcoal,
      borderTop: palette.borderDefault,
      activeColor: isLight
        ? primitives.colors.safetyOrangeDeep
        : primitives.colors.highVisOrange,
      inactiveColor: palette.textMuted,
    },
  };
}

export interface TradeVoiceTheme {
  mode: ThemeMode;
  colors: SemanticPalette;
  components: ComponentTokens;
  typography: typeof typography;
  spacing: typeof spacing;
  radii: typeof radii;
  shadows: typeof shadows;
  hitTargets: typeof hitTargets;
  iconSizes: typeof iconSizes;
  motion: typeof motion;
  layout: typeof layout;
  fonts: typeof fonts;
}

export function getTheme(mode: ThemeMode = 'light'): TradeVoiceTheme {
  const palette = semantic[mode];
  return {
    mode,
    colors: palette,
    components: buildComponentTokens(palette),
    typography,
    spacing,
    radii,
    shadows,
    hitTargets,
    iconSizes,
    motion,
    layout,
    fonts,
  };
}

export const lightTheme = getTheme('light');
export const darkTheme = getTheme('dark');

export default lightTheme;
