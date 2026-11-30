// A softly pulsing block that holds the place of content still loading, so the
// layout does not jump when it arrives.

import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@shopify/restyle';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import type { AppTheme } from '../lib/restyle';

const PULSE_MS = 700;

export const Skeleton: React.FC<{ style?: StyleProp<ViewStyle>; testID?: string }> = ({
  style,
  testID,
}) => {
  const theme = useTheme<AppTheme>();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: PULSE_MS }), -1, true);
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[{ backgroundColor: theme.colors.surface2, borderRadius: 8 }, style, pulse]}
      testID={testID}
    />
  );
};
