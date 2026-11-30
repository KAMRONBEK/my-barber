// Last sign-up screen: the password, typed twice to catch typos, with the
// rules ticking off as they are met. Creating the account signs the user in;
// the root layout then navigates.

import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Icon } from '../../src/atoms/Icon';
import { Input } from '../../src/atoms/Input';
import { Text } from '../../src/atoms/Text';
import { SignupStep } from '../../src/templates/SignupStep';
import { ConsentNote } from '../../src/molecules/ConsentNote';
import { registerBarber, registerClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/lib/auth';
import { authErrorKey } from '../../src/lib/authErrors';
import { useSignupDraftStore } from '../../src/lib/signupDraft';
import { passwordErrors } from '../../src/lib/signupForm';
import type { AppTheme } from '../../src/lib/restyle';

const AUTOFOCUS_DELAY_MS = 450;

export default function SignupPasswordScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const signIn = useAuthStore((s) => s.signIn);
  const draft = useSignupDraftStore((s) => s.draft);
  const verification = useSignupDraftStore((s) => s.verification);
  const reject = useSignupDraftStore((s) => s.reject);
  const reset = useSignupDraftStore((s) => s.reset);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const created = useRef(false);

  const problems = passwordErrors(password, confirm);
  const ready = Object.keys(problems).length === 0;
  const total = draft?.role === 'barber' ? 5 : 3;

  // Opened without the earlier screens (a deep link, or a reloaded app).
  useEffect(() => {
    if (!draft && !created.current) router.replace('/(auth)/signup' as any);
    // The code step comes first; a changed phone number has to be confirmed again.
    else if (draft && verification?.phone !== draft.body.phone) {
      router.replace('/(auth)/otp' as any);
    }
  }, [draft, verification, router]);

  useEffect(() => {
    const timer = setTimeout(() => passwordRef.current?.focus(), AUTOFOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  async function onSubmit() {
    if (!draft || !ready || submitting) return;
    Keyboard.dismiss();
    setSubmitting(true);
    setFailure(null);
    try {
      if (draft.role === 'barber') {
        const { token, barber } = await registerBarber({
          ...draft.body,
          password,
          verificationToken: verification?.token,
        });
        await signIn(token, barber, 'barber', { welcome: true });
      } else {
        const { token, client } = await registerClient({
          ...draft.body,
          password,
          verificationToken: verification?.token,
        });
        await signIn(token, client, 'client');
      }
      created.current = true;
      reset();
    } catch (error) {
      const key = authErrorKey(error, 'signup.errors.failed');
      // A taken phone or username is fixed on the first screen.
      if (key === 'signup.errors.phoneTaken' || key === 'signup.errors.usernameTaken') {
        reject(key === 'signup.errors.phoneTaken' ? { phone: key } : { username: key });
        router.dismissTo('/(auth)/signup' as any);
      } else {
        setFailure(t(key));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SignupStep
      step={total}
      total={total}
      title={t('signup.passwordTitle')}
      body={t('signup.passwordBody')}
      failure={failure}
      buttonLabel={t('auth.createAccount')}
      onContinue={onSubmit}
      disabled={!ready}
      loading={submitting}
      testID="signup-submit"
      note={<ConsentNote />}
    >
      <Input
        ref={passwordRef}
        label={t('auth.password')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setFailure(null);
        }}
        secureTextEntry
        revealable
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
        testID="signup-password"
      />
      <Input
        ref={confirmRef}
        label={t('signup.passwordRepeat')}
        value={confirm}
        onChangeText={(text) => {
          setConfirm(text);
          setFailure(null);
        }}
        secureTextEntry
        revealable
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        testID="signup-password-confirm"
      />
      <Rule met={!problems.password} label={t('signup.ruleLength')} />
      <Rule met={!problems.confirm} label={t('signup.ruleMatch')} />
    </SignupStep>
  );
}

const Rule: React.FC<{ met: boolean; label: string }> = ({ met, label }) => {
  const theme = useTheme<AppTheme>();
  return (
    <View style={styles.rule} accessibilityState={{ checked: met }}>
      <View
        style={[styles.mark, { borderColor: met ? theme.colors.success : theme.colors.border }]}
      >
        {met ? (
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Icon name="check" size={12} color={theme.colors.success} strokeWidth={2.6} />
          </Animated.View>
        ) : null}
      </View>
      <Text style={{ fontSize: 13, color: met ? theme.colors.fg : theme.colors.muted }}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  rule: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  mark: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
