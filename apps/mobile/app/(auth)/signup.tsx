// Sign-up, first screen: who you are. A client only needs a name and phone
// before the password; a barber goes on to the salon and working hours.

import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { Text } from '../../src/atoms/Text';
import { PillButton } from '../../src/molecules/PillButton';
import { SignupField } from '../../src/molecules/SignupField';
import { SignupStep } from '../../src/templates/SignupStep';
import { useEntryStore } from '../../src/lib/entry';
import {
  barberStepErrors,
  buildClientSignup,
  maskDate,
  type SignupField as FieldName,
} from '../../src/lib/signupForm';
import { useSignupDraftStore } from '../../src/lib/signupDraft';
import { useSignupFields } from '../../src/lib/useSignupFields';
import type { AppTheme } from '../../src/lib/restyle';
import { useCanGoBack } from '../../src/lib/useCanGoBack';

const ORDER: FieldName[] = ['firstName', 'lastName', 'username', 'phone', 'birthDate'];
/** The keyboard opens once the screen has arrived, not during its animation. */
const AUTOFOCUS_DELAY_MS = 450;

export default function SignupScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { t } = useTranslation();
  const role = useEntryStore((s) => s.role);
  const setDraft = useSignupDraftStore((s) => s.setDraft);
  const rejected = useSignupDraftStore((s) => s.rejected);
  const clearRejected = useSignupDraftStore((s) => s.clearRejected);
  const { values, invalid, scrollRef, bind, focus, showErrors } = useSignupFields(ORDER);
  const [failure, setFailure] = useState<string | null>(null);
  const isBarber = role === 'barber';

  useEffect(() => {
    if (useSignupDraftStore.getState().values.firstName) return undefined;
    const timer = setTimeout(() => focus('firstName'), AUTOFOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [focus]);

  // What was wrong for one role does not apply to the other: a number taken by
  // a client account is still free for a barber.
  const checkedRole = useRef(role);
  useEffect(() => {
    if (checkedRole.current === role) return;
    checkedRole.current = role;
    showErrors({});
  }, [role, showErrors]);

  // The password step sends us back when the phone or username is taken.
  useEffect(() => {
    if (!rejected) return;
    showErrors(rejected);
    setFailure(t('signup.errors.checkFields'));
    clearRejected();
  }, [rejected, clearRejected, showErrors, t]);

  function onContinue() {
    if (isBarber) {
      const errors = barberStepErrors('about', values, null);
      if (Object.keys(errors).length > 0) {
        showErrors(errors);
        setFailure(t('signup.errors.checkFields'));
        return;
      }
      setFailure(null);
      Keyboard.dismiss();
      router.push('/(auth)/signup-salon' as any);
      return;
    }
    const form = buildClientSignup(values);
    if (!form.ok) {
      showErrors(form.errors);
      setFailure(t('signup.errors.checkFields'));
      return;
    }
    setFailure(null);
    Keyboard.dismiss();
    setDraft({ role: 'client', body: form.body });
    router.push('/(auth)/signup-password' as any);
  }

  const next = (name: FieldName) => ({
    returnKeyType: 'next' as const,
    submitBehavior: 'submit' as const,
    onSubmitEditing: () => focus(name),
  });

  return (
    <SignupStep
      step={1}
      total={isBarber ? 4 : 2}
      scrollRef={scrollRef}
      showBack={canGoBack}
      action={
        <PillButton
          label={t('signup.haveAccount')}
          onPress={() => router.dismissTo('/(auth)/login' as any)}
          testID="signup-to-login"
        />
      }
      title={t(isBarber ? 'signup.aboutTitle' : 'signup.clientTitle')}
      body={t(isBarber ? 'signup.aboutBody' : 'signup.clientBody')}
      failure={invalid ? failure : null}
      onContinue={onContinue}
      testID="signup-continue"
    >
      <Text
        onPress={() => router.push('/select-role')}
        style={[styles.role, { color: theme.colors.muted }]}
        accessibilityRole="button"
        testID="signup-switch-role"
      >
        {t(`profile.role.${role}`)} ·{' '}
        <Text style={[styles.role, styles.roleLink, { color: theme.colors.accent }]}>
          {t('auth.switchRole')}
        </Text>
      </Text>

      <SignupField
        {...bind('firstName')}
        label={t('signup.firstName')}
        textContentType="givenName"
        testID="signup-firstName"
        {...next('lastName')}
      />
      <SignupField
        {...bind('lastName')}
        label={t(isBarber ? 'signup.lastName' : 'signup.lastNameOptional')}
        textContentType="familyName"
        testID="signup-lastName"
        {...next(isBarber ? 'username' : 'phone')}
      />
      {isBarber ? (
        <SignupField
          {...bind('username')}
          label={t('auth.username')}
          autoCapitalize="none"
          textContentType="username"
          testID="signup-username"
          {...next('phone')}
        />
      ) : null}
      <SignupField
        phone
        {...bind('phone')}
        // The number pad has no return key: a complete number moves on itself.
        onChangeText={(digits) => {
          bind('phone').onChangeText(digits);
          if (digits.length === 9) {
            if (isBarber) focus('birthDate');
            else Keyboard.dismiss();
          }
        }}
        label={t('signup.phone')}
        testID="signup-phone"
      />
      {isBarber ? (
        <SignupField
          {...bind('birthDate', maskDate)}
          label={t('signup.birthDate')}
          keyboardType="number-pad"
          placeholder={t('signup.birthDateHint')}
          testID="signup-birthDate"
        />
      ) : null}
    </SignupStep>
  );
}

const styles = StyleSheet.create({
  role: { fontSize: 13, marginTop: -8, marginBottom: 18 },
  roleLink: { fontWeight: '600' },
});
