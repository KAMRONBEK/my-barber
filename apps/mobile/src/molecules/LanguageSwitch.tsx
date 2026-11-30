// UZ / RU toggle for the signed-out screens, where the profile's language
// screen cannot be reached yet.

import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '../atoms/Text';
import { useLocaleStore } from '../lib/locale';
import { hapticSelection } from '../lib/haptics';
import type { SupportedLocale } from '../lib/i18n';
import type { AppTheme } from '../lib/restyle';

const OPTIONS: Array<{ locale: SupportedLocale; label: string; name: string }> = [
  { locale: 'uz', label: 'UZ', name: 'O‘zbekcha' },
  { locale: 'ru', label: 'RU', name: 'Русский' },
];
const SEGMENT = 44;
const PADDING = 3;

export const LanguageSwitch: React.FC = () => {
  const theme = useTheme<AppTheme>();
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);
  const index = Math.max(
    0,
    OPTIONS.findIndex((o) => o.locale === locale),
  );
  const offset = useSharedValue(index * SEGMENT);

  useEffect(() => {
    offset.value = withTiming(index * SEGMENT, { duration: 220 });
  }, [index, offset]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View
      style={[
        styles.track,
        { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border },
      ]}
    >
      <Animated.View style={[styles.thumb, { backgroundColor: theme.colors.accent }, thumb]} />
      {OPTIONS.map((option) => {
        const selected = option.locale === locale;
        return (
          <Pressable
            key={option.locale}
            onPress={() => {
              if (selected) return;
              hapticSelection();
              void setLocale(option.locale);
            }}
            hitSlop={{ top: 8, bottom: 8 }}
            style={styles.segment}
            accessibilityRole="button"
            accessibilityLabel={option.name}
            accessibilityState={{ selected }}
            testID={`language-switch-${option.locale}`}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: selected ? theme.colors.onAccent : theme.colors.muted,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PADDING,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    width: SEGMENT,
    borderRadius: 999,
  },
  segment: {
    width: SEGMENT,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
