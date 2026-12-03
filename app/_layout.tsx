import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
} from '@expo-google-fonts/barlow-condensed';
import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import {
  Cinzel_400Regular,
  Cinzel_700Bold,
} from '@expo-google-fonts/cinzel';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';

import { useWebCabStore } from '../components/landing/webCabStore';
import { useTradeTheme } from '../components/useTradeTheme';
import {
  checkPremiumEntitlement,
  initPurchases,
  syncPurchasesUser,
} from '../lib/purchases';
import { planAfterSignOut } from '../lib/planResolution';
import { readAuthSession } from '../lib/supabase';
import { useTradeVoiceStore } from '../store/useTradeVoiceStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

const ONBOARDING_EXEMPT_ROUTES = new Set(['/onboarding', '/privacy', '/terms']);

export default function RootLayout() {
  const theme = useTradeTheme();
  const router = useRouter();
  const pathname = usePathname();

  const isStandaloneApp = useWebCabStore((state) => state.isStandaloneApp);
  const initWebCabFromUrl = useWebCabStore((state) => state.initFromUrl);

  const hasCompletedOnboarding = useTradeVoiceStore(
    (state) => state.hasCompletedOnboarding
  );
  const setAuthUser = useTradeVoiceStore((state) => state.setAuthUser);
  const setPlan = useTradeVoiceStore((state) => state.setPlan);
  const hydrateFromCloud = useTradeVoiceStore((state) => state.hydrateFromCloud);

  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    Cinzel_400Regular,
    Cinzel_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  const [hydrated, setHydrated] = useState<boolean>(() => {
    try {
      return useTradeVoiceStore.persist?.hasHydrated?.() ?? true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    let mounted = true;

    const persistApi = useTradeVoiceStore.persist;
    if (persistApi?.hasHydrated?.()) {
      setHydrated(true);
    }

    const unsubscribe = persistApi?.onFinishHydration?.(() => {
      if (mounted) setHydrated(true);
    });

    const fallbackTimer = setTimeout(() => {
      if (mounted) setHydrated(true);
    }, 1200);

    return () => {
      mounted = false;
      clearTimeout(fallbackTimer);
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrapServices() {
      try {
        await initPurchases();
        const sessionRead = await readAuthSession();
        if (!active) return;

        if (sessionRead.status === 'signed_in') {
          const session = sessionRead.session;
          setAuthUser(session.user.id, session.user.email ?? null);
          const [syncedPro, activePro] = await Promise.all([
            syncPurchasesUser(session.user.id),
            checkPremiumEntitlement(),
          ]);
          if (!active) return;
          const rcPro = syncedPro || activePro;
          const synced = await hydrateFromCloud(session.user.id, {
            hasActiveRevenueCat: rcPro,
          });
          if (!active) return;
          if (!synced && rcPro) {
            setPlan('premium');
          }
        } else if (sessionRead.status === 'signed_out') {
          setAuthUser(null, null);
          const activePro = await checkPremiumEntitlement();
          if (!active) return;
          setPlan(planAfterSignOut(activePro));
        } else {
          const activePro = await checkPremiumEntitlement();
          if (active && activePro) {
            setPlan('premium');
          }
        }
      } catch {
        // Offline-first: startup gracefully continues with local persisted state
      }
    }

    void bootstrapServices();

    return () => {
      active = false;
    };
  }, [hydrateFromCloud, setAuthUser, setPlan]);

  useEffect(() => {
    if ((fontsLoaded || fontError) && hydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, hydrated]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      initWebCabFromUrl();
    }
  }, [initWebCabFromUrl]);

  useEffect(() => {
    if (Platform.OS === 'web' && !isStandaloneApp) return;
    if (!hydrated || (!fontsLoaded && !fontError)) return;
    if (!hasCompletedOnboarding && !ONBOARDING_EXEMPT_ROUTES.has(pathname)) {
      router.replace('/onboarding');
    }
  }, [
    fontsLoaded,
    fontError,
    hasCompletedOnboarding,
    hydrated,
    isStandaloneApp,
    pathname,
    router,
  ]);

  if (!fontsLoaded && !fontError) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.bgCabHeader,
        }}
      />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.bgCanvas },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="invoice/[id]" options={{ headerShown: false }} />
          <Stack.Screen
            name="upgrade"
            options={{
              headerShown: false,
              presentation: 'modal',
            }}
          />
          <Stack.Screen name="privacy" options={{ headerShown: false }} />
          <Stack.Screen name="terms" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" options={{ headerShown: false }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

