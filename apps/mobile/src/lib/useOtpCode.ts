// The code step shared by sign-up and password reset: sends the code when the
// screen opens, lets the person ask again after a wait, and checks the digits
// as soon as the last one is typed.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type TextInput } from 'react-native';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { sendOtp, verifyOtp } from './api';
import { authErrorKey } from './authErrors';

export const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
const AUTOFOCUS_DELAY_MS = 450;

export function useOtpCode(phone: string, onVerified: (token: string) => void) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  // Whether a code has actually gone out: the screen only says so then.
  const [sent, setSent] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const send = useCallback(async () => {
    if (!phone) return;
    setFailure(null);
    setSeconds(RESEND_SECONDS);
    try {
      await sendOtp(phone);
      setSent(true);
    } catch (error) {
      setFailure(t(authErrorKey(error, 'otp.sendFailed')));
      // Nothing went out, so there is nothing to wait for before trying again.
      setSeconds(0);
    }
  }, [phone, t]);

  // Once per visit.
  useEffect(() => {
    void send();
    const timer = setTimeout(() => inputRef.current?.focus(), AUTOFOCUS_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = useCallback(
    async (value: string) => {
      if (!phone || value.length !== OTP_LENGTH || checking) return;
      Keyboard.dismiss();
      setChecking(true);
      setFailure(null);
      try {
        onVerified(await verifyOtp(phone, value));
      } catch (error) {
        const wrong = isAxiosError(error) && error.response?.status === 401;
        setFailure(t(wrong ? 'otp.wrongCode' : authErrorKey(error, 'otp.verifyFailed')));
        setCode('');
        setTimeout(() => inputRef.current?.focus(), 100);
      } finally {
        setChecking(false);
      }
    },
    [phone, checking, onVerified, t],
  );

  const onChange = useCallback(
    (text: string) => {
      const digits = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
      setCode(digits);
      setFailure(null);
      if (digits.length === OTP_LENGTH) void verify(digits);
    },
    [verify],
  );

  return { code, onChange, failure, checking, seconds, sent, send, verify, inputRef };
}
