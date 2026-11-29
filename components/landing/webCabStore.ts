import { Platform } from 'react-native';
import { create } from 'zustand';

import {
  isStandalonePwa,
  readCabQueryParam as readCabParamFromSearch,
} from '../../lib/iosPwa';

interface WebCabStoreState {
  isStandaloneApp: boolean;
  isWebCabOpen: boolean;
  initializedFromUrl: boolean;
  initFromUrl: () => void;
  openWebCab: () => void;
  closeWebCab: () => void;
}

function syncCabQueryParam(enabled: boolean): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (enabled) {
      url.searchParams.set('cab', '1');
    } else {
      url.searchParams.delete('cab');
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Non-fatal in restricted browser contexts
  }
}

function readInitialFlags(): { isStandaloneApp: boolean; isWebCabOpen: boolean } {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { isStandaloneApp: false, isWebCabOpen: false };
  }
  const standalone = isStandalonePwa();
  return {
    isStandaloneApp: standalone,
    isWebCabOpen: standalone || readCabParamFromSearch(),
  };
}

const initialFlags = readInitialFlags();

export const useWebCabStore = create<WebCabStoreState>((set, get) => ({
  isStandaloneApp: initialFlags.isStandaloneApp,
  isWebCabOpen: initialFlags.isWebCabOpen,
  initializedFromUrl: false,

  initFromUrl: () => {
    if (get().initializedFromUrl) return;
    const nextFlags = readInitialFlags();
    set({
      isStandaloneApp: nextFlags.isStandaloneApp,
      isWebCabOpen: nextFlags.isWebCabOpen,
      initializedFromUrl: true,
    });
  },

  openWebCab: () => {
    const standalone = Platform.OS === 'web' ? isStandalonePwa() : false;
    if (!standalone) {
      syncCabQueryParam(true);
    }
    set({
      isStandaloneApp: standalone,
      isWebCabOpen: true,
      initializedFromUrl: true,
    });
  },

  closeWebCab: () => {
    if (get().isStandaloneApp) {
      // Standalone Home Screen app stays inside the full-screen Truck-Cab experience
      set({ isWebCabOpen: true, initializedFromUrl: true });
      return;
    }
    syncCabQueryParam(false);
    set({ isWebCabOpen: false, initializedFromUrl: true });
  },
}));
