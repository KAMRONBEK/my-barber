// The bar under "preparing your workspace": fills over the length of the wait.

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { AppTheme } from '../lib/restyle';

export const WelcomeProgress: React.FC<{ durationMs: number }> = ({ durationMs }) => {
  const theme = useTheme<AppTheme>();
  const filled = useSharedValue(0);

  useEffect(() => {
    filled.value = withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.quad) });
  }, [durationMs, filled]);

  const style = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));

  return (
    <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
      <Animated.View style={[styles.fill, { backgroundColor: theme.colors.accent }, style]} />
    </View>
  );
};

const styles = StyleSheet.create({
  track: { width: 180, height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 16 },
  fill: { height: 4, borderRadius: 2 },
});
