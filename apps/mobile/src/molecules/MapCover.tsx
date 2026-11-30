// Hides the map's empty grid while its tiles load, then fades away.

import React, { useEffect, useState, type PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '@shopify/restyle';
import Animated, { FadeOut } from 'react-native-reanimated';
import type { AppTheme } from '../lib/restyle';

/** The map is shown after this long even if it never reports being loaded. */
export const MAP_COVER_TIMEOUT_MS = 3_000;

interface Props {
  loaded: boolean;
  timeoutMs?: number;
}

export const MapCover: React.FC<PropsWithChildren<Props>> = ({
  loaded,
  timeoutMs = MAP_COVER_TIMEOUT_MS,
  children,
}) => {
  const theme = useTheme<AppTheme>();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), timeoutMs);
    return () => clearTimeout(timer);
  }, [timeoutMs]);

  if (loaded || timedOut) return null;
  return (
    <Animated.View
      exiting={FadeOut.duration(250)}
      pointerEvents="none"
      style={[styles.cover, { backgroundColor: theme.colors.surface2 }]}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
