// Small outlined action, e.g. "switch role" or "I have an account".

import React from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { PressableScale } from '../atoms/PressableScale';
import { Text } from '../atoms/Text';
import type { AppTheme } from '../lib/restyle';

interface Props {
  label: string;
  onPress: () => void;
  testID?: string;
}

export const PillButton: React.FC<Props> = ({ label, onPress, testID }) => {
  const theme = useTheme<AppTheme>();
  return (
    <PressableScale
      onPress={onPress}
      containerStyle={styles.container}
      style={[
        styles.pill,
        { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border },
      ]}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={{ color: theme.colors.fg, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  container: { flexShrink: 1 },
  pill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
