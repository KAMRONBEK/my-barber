// The barber page while it loads: cover, stats, text and the booking button
// where they will appear.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@shopify/restyle';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { BackButton } from '../atoms/BackButton';
import { Skeleton } from '../atoms/Skeleton';
import type { AppTheme } from '../lib/restyle';

export const ShopSkeleton: React.FC<{ coverHeight: number }> = ({ coverHeight }) => {
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  // Light status bar icons over the dark cover, only while this page is on top.
  const isFocused = useIsFocused();
  // The usual placeholder tone is too close to the page background.
  const onPage = { backgroundColor: theme.colors.border };
  return (
    <View style={[styles.page, { backgroundColor: theme.colors.bg }]} testID="shop-skeleton">
      {isFocused ? <StatusBar style="light" /> : null}
      <View style={[styles.cover, { height: coverHeight }]}>
        <View style={[styles.back, { top: insets.top + 12 }]}>
          <BackButton tone="dark" />
        </View>
        <Skeleton style={styles.coverName} />
        <Skeleton style={styles.coverTitle} />
      </View>
      <Skeleton style={[styles.stats, onPage]} />
      <View style={styles.section}>
        <Skeleton style={[styles.heading, onPage]} />
        <Skeleton style={[styles.text, onPage]} />
        <Skeleton style={[styles.textShort, onPage]} />
        <Skeleton style={[styles.button, onPage]} />
      </View>
    </View>
  );
};

const onCover = { backgroundColor: 'rgba(255,255,255,0.14)' };

const styles = StyleSheet.create({
  page: { flex: 1 },
  cover: { backgroundColor: '#161616', justifyContent: 'flex-end', padding: 20, gap: 10 },
  back: { position: 'absolute', left: 20 },
  coverName: { ...onCover, width: '55%', height: 26 },
  coverTitle: { ...onCover, width: '35%', height: 14 },
  stats: { height: 70, marginTop: 16, marginHorizontal: 20, borderRadius: 18 },
  section: { paddingHorizontal: 20, paddingTop: 22, gap: 10 },
  heading: { width: '30%', height: 17 },
  text: { width: '92%', height: 13 },
  textShort: { width: '64%', height: 13 },
  button: { height: 52, marginTop: 14, borderRadius: 999 },
});
