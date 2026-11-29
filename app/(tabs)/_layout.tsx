import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FileText, Mic, PhoneMissed, Settings } from 'lucide-react-native';

import { useWebCabStore } from '../../components/landing/webCabStore';
import { useTradeTheme } from '../../components/useTradeTheme';
import { iconSizes, layout, primitives } from '../../constants/theme';

export default function TabsLayout() {
  const theme = useTradeTheme();
  const insets = useSafeAreaInsets();
  const isWebCabOpen = useWebCabStore((state) => state.isWebCabOpen);
  const isStandaloneApp = useWebCabStore((state) => state.isStandaloneApp);
  const hideWebTabBar = Platform.OS === 'web' && !isWebCabOpen && !isStandaloneApp;

  const bottomInset = Math.max(insets.bottom, 8);
  const tabBarHeight = layout.tabBarHeight + insets.bottom;
  const activeTint = primitives.colors.safetySignalOrange;
  const inactiveTint = theme.components.tabBar.inactiveColor;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: activeTint,
        tabBarInactiveTintColor: inactiveTint,
        tabBarHideOnKeyboard: true,
        tabBarStyle: hideWebTabBar
          ? { display: 'none' }
          : {
              height: tabBarHeight,
              paddingTop: 8,
              paddingBottom: bottomInset,
              backgroundColor: theme.components.tabBar.bg,
              borderTopWidth: primitives.borderWidth.structural,
              borderTopColor: theme.components.tabBar.borderTop,
              elevation: 8,
            },
        tabBarLabelStyle: {
          fontFamily: theme.fonts.sansBold,
          fontSize: 12,
          lineHeight: 16,
          letterSpacing: 0.4,
          marginTop: 2,
        },
        tabBarItemStyle: {
          minHeight: 52,
          justifyContent: 'center',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Voice',
          tabBarAccessibilityLabel: 'Voice to invoice tab',
          tabBarIcon: ({ color }) => (
            <Mic
              size={iconSizes.md}
              color={color}
              strokeWidth={iconSizes.strokeWidth}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="invoices"
        options={{
          title: 'Invoices',
          tabBarAccessibilityLabel: 'Invoices ledger tab',
          tabBarIcon: ({ color }) => (
            <FileText
              size={iconSizes.md}
              color={color}
              strokeWidth={iconSizes.strokeWidth}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{
          title: 'Leads',
          tabBarAccessibilityLabel: 'Missed-call leads tab',
          tabBarIcon: ({ color }) => (
            <PhoneMissed
              size={iconSizes.md}
              color={color}
              strokeWidth={iconSizes.strokeWidth}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Shop',
          tabBarAccessibilityLabel: 'Shop profile and settings tab',
          tabBarIcon: ({ color }) => (
            <Settings
              size={iconSizes.md}
              color={color}
              strokeWidth={iconSizes.strokeWidth}
            />
          ),
        }}
      />
    </Tabs>
  );
}

