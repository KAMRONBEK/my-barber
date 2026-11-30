// Top row of the signed-out screens: navigation on the left, language on the
// right, at the same height everywhere so it does not move between screens.

import React, { type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { LanguageSwitch } from './LanguageSwitch';

export const AuthTopBar: React.FC<PropsWithChildren> = ({ children }) => (
  <View style={styles.bar}>
    <View style={styles.left}>{children}</View>
    <LanguageSwitch />
  </View>
);

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    minHeight: 48,
    gap: 12,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
});
