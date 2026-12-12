// Forgot password, in three steps: the phone number, the code sent to it, and
// the new password. The API only changes a password for a phone that passed the
// code check.

import React, { useCallback, useRef, useState } from 'react';
import { Keyboard, Linking, View, type TextInput } from 'react-native';
import { popup } from '../../src/lib/popup';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { isAxiosError } from 'axios';
import { Button } from '../../src/atoms/Button';
import { Input } from '../../src/atoms/Input';
import { OtpInput } from '../../src/molecules/OtpInput';
import { PhoneInput } from '../../src/molecules/PhoneInput';
import { SignupStep } from '../../src/templates/SignupStep';
import { resetPassword } from '../../src/lib/api';
import { authErrorKey } from '../../src/lib/authErrors';
import { useEntryStore } from '../../src/lib/entry';
import { supportMailto } from '../../src/lib/links';
import { formatPhone, phoneFromLocal } from '../../src/lib/phone';
import { passwordErrors } from '../../src/lib/signupForm';
import { OTP_LENGTH, useOtpCode } from '../../src/lib/useOtpCode';
import type { AppTheme } from '../../src/lib/restyle';

type Stage = 'phone' | 'code' | 'password';
const TOTAL = 3;

export default function ResetPasswordScreen() {
  const [stage, setStage] = useState<Stage>('phone');
  const [phone, setPhone] = useState('');
  const [token, setToken] = useState('');

  if (stage === 'phone') {
    return (
      <PhoneStage
        onNext={(value) => {
          setPhone(value);
          setStage('code');
        }}
      />
    );
  }
  if (stage === 'code') {
    return (
      <CodeStage
        phone={phone}
        onVerified={(value) => {
          setToken(value);
          setStage('password');
        }}
      />
    );
  }
  return <PasswordStage phone={phone} token={token} />;
}

function PhoneStage({ onNext }: { onNext: (phone: string) => void }) {
  const { t } = useTranslation();
  const [local, setLocal] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  function onContinue() {
    const full = phoneFromLocal(local);
    if (!full) {
      setFailure(t('signup.errors.phone'));
      return;
    }
    Keyboard.dismiss();
    onNext(full);
  }

  return (
    <SignupStep
      step={1}
      total={TOTAL}
      title={t('reset.title')}
      body={t('reset.phoneBody')}
      failure={failure}
      buttonLabel={t('reset.sendCode')}
      onContinue={onContinue}
      disabled={local.length === 0}
      testID="reset-phone-submit"
    >
      <PhoneInput
        label={t('signup.phone')}
        value={local}
        onChangeText={(value) => {
          setLocal(value);
          setFailure(null);
        }}
        testID="reset-phone"
      />
    </SignupStep>
  );
}

function CodeStage({ phone, onVerified }: { phone: string; onVerified: (token: string) => void }) {
  const { t } = useTranslation();
  const otp = useOtpCode(
    phone,
    useCallback((token: string) => onVerified(token), [onVerified]),
  );

  return (
    <SignupStep
      step={2}
      total={TOTAL}
      title={t('otp.title')}
      body={t(otp.sent ? 'otp.body' : 'otp.bodyUnsent', { phone: formatPhone(phone) })}
      failure={otp.failure}
      buttonLabel={t('otp.confirm')}
      onContinue={() => void otp.verify(otp.code)}
      disabled={otp.code.length !== OTP_LENGTH}
      loading={otp.checking}
      testID="reset-code-submit"
    >
      <OtpInput
        value={otp.code}
        onChange={otp.onChange}
        seconds={otp.seconds}
        onResend={() => void otp.send()}
        inputRef={otp.inputRef}
        error={!!otp.failure}
      />
    </SignupStep>
  );
}

function PasswordStage({ phone, token }: { phone: string; token: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useTheme<AppTheme>();
  const role = useEntryStore((s) => s.role);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirmRef = useRef<TextInput>(null);

  const ready = Object.keys(passwordErrors(password, confirm)).length === 0;

  async function onSubmit() {
    if (!ready || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    setFailure(null);
    try {
      await resetPassword({ role, phone, verificationToken: token, newPassword: password });
      popup.notice(t('reset.doneTitle'), t('reset.doneBody'));
      router.replace('/(auth)/login' as any);
    } catch (error) {
      const code = isAxiosError(error) ? (error.response?.data as { code?: string })?.code : null;
      if (code === 'RESET_UNAVAILABLE') {
        setUnavailable(true);
        setFailure(t('reset.unavailable'));
      } else if (code === 'ACCOUNT_NOT_FOUND') {
        setFailure(t('reset.notFound'));
      } else {
        setFailure(t(authErrorKey(error, 'reset.failed')));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <SignupStep
      step={3}
      total={TOTAL}
      title={t('reset.newPasswordTitle')}
      body={t('reset.newPasswordBody')}
      failure={failure}
      buttonLabel={t('reset.save')}
      onContinue={() => void onSubmit()}
      disabled={!ready}
      loading={saving}
      testID="reset-submit"
    >
      <Input
        label={t('reset.newPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        revealable
        autoCapitalize="none"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        testID="reset-password"
      />
      <Input
        ref={confirmRef}
        label={t('signup.passwordRepeat')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        revealable
        autoCapitalize="none"
        textContentType="newPassword"
        testID="reset-confirm"
      />
      {unavailable ? (
        <View style={{ marginTop: 8 }}>
          <Button
            variant="secondary"
            fullWidth
            label={t('help.writeSupport')}
            onPress={() => void Linking.openURL(supportMailto(t('help.forgotSubject')))}
            testID="reset-support"
          />
        </View>
      ) : null}
    </SignupStep>
  );
}
