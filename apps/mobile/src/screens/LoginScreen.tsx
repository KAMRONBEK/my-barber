// Login screen. Matches OD's 03-login.html shape.
// Apple and Google sign-in are commented out until the product decides whether
// it needs them; the blocks are kept so they can be restored.

import React, { useRef, useState } from 'react';
import {
  Keyboard,
  Linking,
  Pressable,
  StyleSheet,
  View,
  type TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text } from '../atoms/Text';
import { BackButton } from '../atoms/BackButton';
import { Input } from '../atoms/Input';
import { Button } from '../atoms/Button';
import { FormScreen } from '../templates/FormScreen';
import { AuthTopBar } from '../molecules/AuthTopBar';
import { PillButton } from '../molecules/PillButton';
import { PhoneInput } from '../molecules/PhoneInput';
import { phoneFromLocal } from '../lib/phone';
import { loginClient, loginBarber } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { authErrorKey } from '../lib/authErrors';
import { useEntryStore } from '../lib/entry';
import type { AppTheme } from '../lib/restyle';
import { useCanGoBack } from '../lib/useCanGoBack';

// There is no self-service password reset (no email or SMS), so the link calls
// support and only appears when a support number is configured.

export const LoginScreen: React.FC = () => {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { t } = useTranslation();
  const signIn = useAuthStore((s) => s.signIn);

  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  // Clients sign in with their phone; older accounts still have a username.
  const [byUsername, setByUsername] = useState(false);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qaTapCount, setQaTapCount] = useState(0);
  const role = useEntryStore((s) => s.role);
  const passwordRef = useRef<TextInput>(null);

  const usesPhone = role !== 'barber' && !byUsername;
  const identifier = usesPhone ? (phoneFromLocal(phone) ?? '') : username.trim();
  const ready = !!identifier && password.length > 0 && !submitting;

  async function onSubmit() {
    if (!ready) return;
    Keyboard.dismiss();
    setSubmitting(true);
    setError(null);
    try {
      if (role === 'barber') {
        const { token, barber } = await loginBarber(identifier, password);
        await signIn(token, barber, 'barber');
      } else {
        const { token, client } = await loginClient(identifier, password);
        await signIn(token, client, 'client');
      }
      // The root layout navigates once the session exists.
    } catch (e) {
      setError(t(authErrorKey(e, 'auth.loginFailed')));
    } finally {
      setSubmitting(false);
    }
  }

  // The reset asks for the phone, a code, then a new password.
  function onForgotPassword() {
    router.push('/(auth)/reset' as any);
  }

  function handleQaTap() {
    const next = (qaTapCount + 1) % 3;
    setQaTapCount(next);
    setByUsername(next !== 0);
    if (next === 1) {
      setUsername('client@test.local');
      setPassword('DevTest12345');
    } else if (next === 2) {
      setUsername('barber@test.local');
      setPassword('DevTest12345');
    } else {
      setUsername('');
      setPassword('');
    }
  }

  return (
    <FormScreen
      header={
        <View>
          <AuthTopBar>
            {canGoBack ? <BackButton testID="login-back" /> : null}
            <PillButton
              label={t('auth.switchRole')}
              onPress={() => router.push('/select-role')}
              testID="login-switch-role"
            />
          </AuthTopBar>
          {__DEV__ && (
            <Pressable onPress={handleQaTap} style={styles.qaBtn} testID="login-qa-fill" />
          )}
        </View>
      }
      footer={
        <>
          <Button
            fullWidth
            label={t('auth.signIn')}
            onPress={onSubmit}
            disabled={!ready}
            loading={submitting}
            testID="login-submit"
          />
          <Button
            fullWidth
            variant="ghost"
            label={t('auth.createAccount')}
            onPress={() => router.push('/(auth)/signup')}
            testID="login-create-account"
          />
        </>
      }
    >
      <Animated.View entering={FadeIn.duration(240)} style={styles.head}>
        <Text style={{ color: theme.colors.muted, fontSize: 14, fontWeight: '500' }}>
          {t(`profile.role.${role}`)}
        </Text>
        <Text
          style={{
            marginTop: 8,
            fontSize: 32,
            lineHeight: 38,
            fontWeight: '700',
            color: theme.colors.fg,
            letterSpacing: -0.6,
          }}
        >
          {t('auth.signInTitle')}
        </Text>
        <Text style={{ marginTop: 6, color: theme.colors.muted, fontSize: 15, lineHeight: 21 }}>
          {t(
            role === 'barber'
              ? 'auth.signInBodyBarber'
              : usesPhone
                ? 'auth.signInBodyPhone'
                : 'auth.signInBody',
          )}
        </Text>
      </Animated.View>

      {usesPhone ? (
        <PhoneInput
          label={t('signup.phone')}
          value={phone}
          onChangeText={(digits) => {
            setPhone(digits);
            // The number pad has no return key: a complete number moves on.
            if (digits.length === 9) passwordRef.current?.focus();
          }}
          testID="login-phone"
        />
      ) : (
        <Input
          label={t(role === 'barber' ? 'auth.phoneOrUsername' : 'auth.username')}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="login-username"
        />
      )}
      <Input
        ref={passwordRef}
        label={t('auth.password')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError(null);
        }}
        secureTextEntry
        revealable
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        testID="login-password"
        errorText={error ?? undefined}
      />

      {role !== 'barber' && (
        <Pressable
          onPress={() => {
            setByUsername((v) => !v);
            setError(null);
          }}
          style={styles.switchWrap}
          accessibilityRole="button"
          testID="login-switch-identifier"
        >
          <Text style={{ color: theme.colors.accent, fontSize: 13, fontWeight: '500' }}>
            {t(byUsername ? 'auth.signInByPhone' : 'auth.signInByUsername')}
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={onForgotPassword}
        style={styles.forgotWrap}
        accessibilityRole="link"
        testID="login-forgot-password"
      >
        <Text style={{ color: theme.colors.accent, fontSize: 13, fontWeight: '500' }}>
          {t('auth.forgotPassword')}
        </Text>
      </Pressable>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  head: { paddingTop: 12, paddingBottom: 24 },
  switchWrap: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: 10,
    paddingVertical: 4,
  },
  // Hidden development shortcut, between the buttons of the top bar.
  qaBtn: {
    position: 'absolute',
    top: 0,
    right: 130,
    width: 44,
    height: 44,
  },
});
