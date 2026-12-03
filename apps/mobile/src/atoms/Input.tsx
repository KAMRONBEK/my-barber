// Themed text input with a label, an error line, a fixed prefix and an
// optional show/hide button for passwords.

import React, { forwardRef, useContext, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { Icon } from './Icon';
import { Text } from './Text';
import type { AppTheme } from '../lib/restyle';
import { RevealFocusedContext } from '../lib/revealContext';

export interface InputProps extends TextInputProps {
  label?: string;
  errorText?: string;
  /** Fixed text shown inside the field before the typed value. */
  prefix?: string;
  /** Adds a button that shows or hides a `secureTextEntry` value. */
  revealable?: boolean;
}

// iOS 26 and later put their own "Done" on a number pad.
const SYSTEM_PAD_DONE = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;
const NUMERIC_PADS = ['number-pad', 'phone-pad', 'decimal-pad', 'numeric'];

/**
 * iOS number pads and multi-line fields have no key that closes them, so the
 * field offers its own "Done" while it has focus. It sits inside the field: the
 * keyboard's height never changes, so nothing above it moves.
 */
function needsDoneButton(props: Pick<TextInputProps, 'keyboardType' | 'multiline'>): boolean {
  return (
    !!props.multiline ||
    (Platform.OS === 'ios' && !SYSTEM_PAD_DONE && !!props.keyboardType && NUMERIC_PADS.includes(props.keyboardType))
  );
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  { label, errorText, prefix, revealable, style, secureTextEntry, onFocus, onBlur, ...textProps },
  ref,
) {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const reveal = useContext(RevealFocusedContext);
  const [revealed, setRevealed] = useState(false);
  const framed = !!prefix || !!revealable;
  const showDone = focused && needsDoneButton(textProps);
  const done = showDone ? <DoneButton testID={textProps.testID ? `${textProps.testID}-done` : 'input-done'} /> : null;
  const frame = {
    backgroundColor: theme.colors.surface2,
    borderColor: errorText ? theme.colors.danger : focused ? theme.colors.fg : theme.colors.border,
    borderWidth: focused || errorText ? 1 : StyleSheet.hairlineWidth,
  };
  const field = (
    <TextInput
      ref={ref}
      placeholderTextColor={theme.colors.muted2}
      // A one-line field closes its keyboard with the key; the rest get a Done button.
      returnKeyType={textProps.multiline ? undefined : 'done'}
      {...textProps}
      secureTextEntry={secureTextEntry && !revealed}
      onFocus={(event) => {
        setFocused(true);
        reveal?.();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        framed ? styles.framedInput : [styles.input, frame],
        { color: theme.colors.fg },
        style,
        // Keep the text clear of the button floating in the corner.
        showDone && textProps.multiline && !framed ? styles.multilineDone : null,
      ]}
    />
  );
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text
          style={{
            color: theme.colors.muted,
            fontSize: 12,
            fontWeight: '500',
            letterSpacing: 0.4,
            marginBottom: 6,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </Text>
      ) : null}
      {framed ? (
        <View style={[styles.input, styles.framed, frame]}>
          {prefix ? (
            <Text style={{ color: theme.colors.fg, fontSize: 15, marginRight: 8 }}>{prefix}</Text>
          ) : null}
          {field}
          {done}
          {revealable ? (
            <Pressable
              onPress={() => setRevealed((v) => !v)}
              hitSlop={12}
              style={styles.reveal}
              accessibilityRole="button"
              accessibilityLabel={t(revealed ? 'auth.hidePassword' : 'auth.showPassword')}
              testID={textProps.testID ? `${textProps.testID}-reveal` : undefined}
            >
              <Icon name={revealed ? 'eye-off' : 'eye'} size={20} color={theme.colors.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View>
          {field}
          {done ? <View style={styles.doneFloat}>{done}</View> : null}
        </View>
      )}
      {errorText ? (
        <Text
          style={{
            color: theme.colors.danger,
            fontSize: 12,
            marginTop: 6,
          }}
        >
          {errorText}
        </Text>
      ) : null}
    </View>
  );
});

const DoneButton: React.FC<{ testID: string }> = ({ testID }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={Keyboard.dismiss}
      hitSlop={10}
      accessibilityRole="button"
      style={[styles.done, { backgroundColor: theme.colors.fg }]}
      testID={testID}
    >
      <Text style={{ color: theme.colors.bg, fontSize: 12, fontWeight: '600' }}>{t('common.done')}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  done: { height: 26, paddingHorizontal: 12, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  multilineDone: { paddingBottom: 44 },
  doneFloat: { position: 'absolute', right: 10, bottom: 10 },
  wrap: {
    width: '100%',
    marginBottom: 14,
  },
  input: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    fontSize: 15,
  },
  framed: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  framedInput: {
    flex: 1,
    height: '100%',
    padding: 0,
    fontSize: 15,
  },
  reveal: { paddingLeft: 10 },
});
