import { Platform } from 'react-native';
import { create } from 'zustand';

interface WebCabStoreState {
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

function readCabQueryParam(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('cab') === '1';
  } catch {
    return false;
  }
}

export const useWebCabStore = create<WebCabStoreState>((set, get) => ({
  isWebCabOpen: readCabQueryParam(),
  initializedFromUrl: false,

  initFromUrl: () => {
    if (get().initializedFromUrl) return;
    set({
      isWebCabOpen: readCabQueryParam(),
      initializedFromUrl: true,
    });
  },

  openWebCab: () => {
    syncCabQueryParam(true);
    set({ isWebCabOpen: true, initializedFromUrl: true });
  },

  closeWebCab: () => {
    syncCabQueryParam(false);
    set({ isWebCabOpen: false, initializedFromUrl: true });
  },
}));
