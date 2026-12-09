// Turns a failed sign-in or sign-up request into a translation key, so the
// user learns what to fix instead of a generic failure.

import { isAxiosError } from 'axios';

const SERVER_MESSAGES: Record<string, string> = {
  'Phone already registered': 'signup.errors.phoneTaken',
  'Username already exists': 'signup.errors.usernameTaken',
  'Account blocked': 'auth.accountBlocked',
  'This number has no Telegram': 'otp.noTelegram',
  'Code service unavailable': 'otp.unavailable',
};

export function authErrorKey(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  if (!error.response) return 'auth.networkError';
  const data = error.response.data as { error?: string; code?: string } | undefined;
  if (error.response.status === 429) {
    return data?.code === 'OTP_TOO_SOON' ? 'otp.tooSoon' : 'auth.tooManyAttempts';
  }
  const message = data?.error;
  return (message && SERVER_MESSAGES[message]) || fallback;
}
