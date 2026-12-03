export type IosWebEnvironment = 'ios_non_safari' | 'ios_safari' | 'desktop';

export interface StandaloneWindowLike {
  navigator?: {
    standalone?: boolean;
    userAgent?: string;
    maxTouchPoints?: number;
  };
  location?: {
    search?: string;
  };
  matchMedia?: (query: string) => { matches?: boolean } | null | undefined;
}

export const IOS_INSTALL_CANONICAL_URL = 'https://workvoice.dreki-solutions.ai/?install=ios';
export const IOS_INSTALL_QR_URL = 'https://workvoice.dreki-solutions.ai/?install=ios';

export function isIosUserAgent(
  userAgent?: string,
  maxTouchPoints?: number
): boolean {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);

  if (!ua) return false;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export function detectIosWebEnvironment(
  userAgent?: string,
  maxTouchPoints?: number
): IosWebEnvironment {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!isIosUserAgent(ua, maxTouchPoints)) {
    return 'desktop';
  }
  const isNonSafari =
    /CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/i.test(ua);
  return isNonSafari ? 'ios_non_safari' : 'ios_safari';
}

export function isStandalonePwa(win?: StandaloneWindowLike): boolean {
  const target =
    win ?? (typeof window !== 'undefined' ? (window as StandaloneWindowLike) : undefined);
  if (!target) return false;

  try {
    if (target.navigator?.standalone === true) {
      return true;
    }
    if (target.matchMedia?.('(display-mode: standalone)')?.matches === true) {
      return true;
    }
    const search = target.location?.search ?? '';
    if (search) {
      const params = new URLSearchParams(search);
      if (params.get('standalone') === '1') {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
}

export function readCabQueryParam(search?: string): boolean {
  try {
    const rawSearch =
      search ?? (typeof window !== 'undefined' ? window.location.search : '');
    if (!rawSearch) return false;
    return new URLSearchParams(rawSearch).get('cab') === '1';
  } catch {
    return false;
  }
}

export function shouldAutoOpenIosInstall(search?: string): boolean {
  try {
    const rawSearch =
      search ?? (typeof window !== 'undefined' ? window.location.search : '');
    if (!rawSearch) return false;
    return new URLSearchParams(rawSearch).get('install') === 'ios';
  } catch {
    return false;
  }
}

export function detectSmsPlatform(
  platformOs: string,
  userAgent?: string,
  maxTouchPoints?: number
): 'android' | 'ios' {
  if (platformOs === 'ios') return 'ios';
  if (platformOs === 'web' && isIosUserAgent(userAgent, maxTouchPoints)) {
    return 'ios';
  }
  return 'android';
}
