// Sign-up step between the details and the password: the code that proves the
// phone number is the person's. Until a real SMS provider is connected the API
// accepts one mock code for every number.

import React, { useCallback, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { OtpInput } from '../../src/molecules/OtpInput';
import { SignupStep } from '../../src/templates/SignupStep';
import { formatPhone } from '../../src/lib/phone';
import { useSignupDraftStore } from '../../src/lib/signupDraft';
import { OTP_LENGTH, useOtpCode } from '../../src/lib/useOtpCode';

export default function OtpScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const draft = useSignupDraftStore((s) => s.draft);
  const setVerification = useSignupDraftStore((s) => s.setVerification);

  const phone = draft?.body.phone ?? '';
  const total = draft?.role === 'barber' ? 5 : 3;

  // Opened without the earlier screens (a deep link, or a reloaded app).
  useEffect(() => {
    if (!draft) router.replace('/(auth)/signup' as any);
  }, [draft, router]);

  const onVerified = useCallback(
    (token: string) => {
      setVerification({ phone, token });
      router.replace('/(auth)/signup-password' as any);
    },
    [phone, setVerification, router],
  );
  const otp = useOtpCode(phone, onVerified);

  return (
    <SignupStep
      step={total - 1}
      total={total}
      title={t('otp.title')}
      body={t(otp.sent ? 'otp.body' : 'otp.bodyUnsent', { phone: formatPhone(phone) })}
      failure={otp.failure}
      buttonLabel={t('otp.confirm')}
      onContinue={() => void otp.verify(otp.code)}
      disabled={otp.code.length !== OTP_LENGTH}
      loading={otp.checking}
      testID="otp-submit"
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
