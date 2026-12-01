// The code as six cells with a "send again" line under it. A hidden field takes
// the typing (and the SMS autofill); the cells only show it. The active cell and
// a wrong code change the border colour over a short, plain transition.

import React from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KEYBOARD_DONE_ID } from './KeyboardDoneBar';
import Animated, {
  Easing,
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../atoms/Text';
import { OTP_LENGTH } from '../lib/useOtpCode';
import type { AppTheme } from '../lib/restyle';

interface Props {
  value: string;
  onChange: (text: string) => void;
  seconds: number;
  onResend: () => void;
  inputRef: React.RefObject<TextInput | null>;
  /** The last code was wrong. */
  error?: boolean;
}

const TRANSITION = { duration: 150, easing: Easing.out(Easing.quad) } as const;

const Cell: React.FC<{ char: string; active: boolean; error: boolean }> = ({
  char,
  active,
  error,
}) => {
  const theme = useTheme<AppTheme>();
  const state = useSharedValue(0);

  // 0 idle, 1 active, 2 error
  React.useEffect(() => {
    state.value = withTiming(error ? 2 : active ? 1 : 0, TRANSITION);
  }, [active, error, state]);

  const frame = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      state.value,
      [0, 1, 2],
      [theme.colors.border, theme.colors.fg, theme.colors.danger],
    ),
  }));

  return (
    <Animated.View
      style={[styles.cell, { backgroundColor: theme.colors.surface2 }, frame]}
      testID="otp-cell"
    >
      {char ? (
        <Animated.View entering={FadeIn.duration(120)}>
          <Text style={[styles.digit, { color: theme.colors.fg }]}>{char}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
};

export const OtpInput: React.FC<Props> = ({
  value,
  onChange,
  seconds,
  onResend,
  inputRef,
  error = false,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const [focused, setFocused] = React.useState(false);

  return (
    <>
      <Text style={[styles.label, { color: theme.colors.muted }]}>{t('otp.label')}</Text>
      <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel={t('otp.label')}>
        <View style={styles.row}>
          {Array.from({ length: OTP_LENGTH }, (_, i) => (
            <Cell
              key={i}
              char={value[i] ?? ''}
              active={focused && i === Math.min(value.length, OTP_LENGTH - 1)}
              error={error}
            />
          ))}
        </View>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          inputAccessoryViewID={Platform.OS === 'ios' ? KEYBOARD_DONE_ID : undefined}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LENGTH}
          caretHidden
          style={styles.hidden}
          testID="otp-input"
        />
      </Pressable>
      <View style={styles.resendRow}>
        {seconds > 0 ? (
          <Text style={{ color: theme.colors.muted, fontSize: 13 }}>
            {t('otp.resendIn', { seconds })}
          </Text>
        ) : (
          <Pressable onPress={onResend} accessibilityRole="button" testID="otp-resend">
            <Text style={{ color: theme.colors.accent, fontSize: 13, fontWeight: '600' }}>
              {t('otp.resend')}
            </Text>
          </Pressable>
        )}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  row: { flexDirection: 'row', gap: 10 },
  cell: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { fontSize: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
  // Covers the cells so a tap lands on it; invisible, it only receives the digits.
  hidden: { ...StyleSheet.absoluteFillObject, opacity: 0.015, color: 'transparent' },
  resendRow: { marginTop: 14, alignItems: 'flex-start' },
});
