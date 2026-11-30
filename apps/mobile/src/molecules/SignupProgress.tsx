// How far through sign-up the person is. The current step fills in as the
// screen arrives.

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import type { AppTheme } from '../lib/restyle';

interface Props {
  /** 1-based */
  step: number;
  total: number;
}

export const SignupProgress: React.FC<Props> = ({ step, total }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const filled = useSharedValue(0);

  useEffect(() => {
    filled.value = withDelay(180, withTiming(1, { duration: 360 }));
  }, [filled]);

  const current = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));

  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityLabel={t('signup.step', { step, total })}
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.track, { backgroundColor: theme.colors.border }]}>
          {i + 1 < step ? (
            <View style={[styles.fill, styles.full, { backgroundColor: theme.colors.accent }]} />
          ) : null}
          {i + 1 === step ? (
            <Animated.View
              style={[styles.fill, { backgroundColor: theme.colors.accent }, current]}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  // The space below keeps scrolled content clear of the bar.
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: 24, paddingVertical: 12 },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  full: { width: '100%' },
});
