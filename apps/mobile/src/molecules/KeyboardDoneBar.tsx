// The bar above iOS's number pads and multi-line fields. Those keyboards have no
// return key, so without this there is no plain way to close them.

import React from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { Text } from '../atoms/Text';
import type { AppTheme } from '../lib/restyle';

/** A field that wants the bar sets this as its `inputAccessoryViewID`. */
export const KEYBOARD_DONE_ID = 'keyboard-done';

export const KeyboardDoneBar: React.FC = () => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE_ID}>
      <View style={[styles.bar, { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border }]}>
        <Pressable
          onPress={Keyboard.dismiss}
          hitSlop={10}
          accessibilityRole="button"
          testID="keyboard-done"
        >
          <Text style={{ color: theme.colors.fg, fontSize: 16, fontWeight: '600' }}>{t('common.done')}</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
};

const styles = StyleSheet.create({
  bar: {
    height: 44,
    paddingHorizontal: 16,
    alignItems: 'flex-end',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
