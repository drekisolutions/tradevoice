import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { drekiColors } from '../../constants/drekiBrand';

/**
 * Subtle 7% opacity Dragon Gold hexagonal geometric pattern layered over Obsidian (#141414).
 */
export function HexBackground() {
  return (
    <View style={styles.container} pointerEvents="none" accessibilityElementsHidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id="dreki-hex-grid"
            width={60}
            height={52}
            patternUnits="userSpaceOnUse"
          >
            <Path
              d="M 15 0 L 45 0 L 60 26 L 45 52 L 15 52 L 0 26 Z"
              fill="none"
              stroke={drekiColors.dragonGold}
              strokeOpacity={0.075}
              strokeWidth={1}
            />
            <Path
              d="M 45 0 L 75 0 M 45 52 L 75 52 M -15 26 L 0 26 M 60 26 L 75 26"
              fill="none"
              stroke={drekiColors.dragonGold}
              strokeOpacity={0.075}
              strokeWidth={1}
            />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={drekiColors.obsidian} />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#dreki-hex-grid)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
  },
});

export default HexBackground;
