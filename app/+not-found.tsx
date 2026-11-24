import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Home } from 'lucide-react-native';

import {
  EmptyWorkshopState,
  ScreenHeader,
  useTradeTheme,
} from '../components';
import { layout, primitives } from '../constants/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  const theme = useTradeTheme();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.bgCanvas }]}>
      <ScreenHeader
        title="ROUTE NOT FOUND"
        subtitle="TradeVoice Cab Navigation"
        showBrandMark
        safeTop
      />
      <View style={styles.body}>
        <View style={styles.inner}>
          <EmptyWorkshopState
            variant="generic"
            title="Wrong Turn on the Route"
            description="That TradeVoice page does not exist. Head back to the Truck-Cab Mic screen."
            actionLabel="Return to Truck Cab"
            actionIcon={Home}
            onAction={() => router.replace('/')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: primitives.space['2xl'],
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
});
