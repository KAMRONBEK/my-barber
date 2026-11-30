// Barber moderation state. The server decides who is approved; the app shows a
// waiting screen to everyone else, and briefly to a barber who just signed up.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { getBarberMe } from './api';
import { useAuthStore, type BarberProfile } from './auth';

/** Accounts created before moderation existed have no status and are approved. */
export function isBarberApproved(barber: BarberProfile | null): boolean {
  return (barber?.approval_status ?? 'approved') === 'approved';
}

/** How long a barber who just signed up sees the waiting screen. */
export const WELCOME_DELAY_MS = 3_000;

/** Ends the post-sign-up wait; the root layout then opens the app. */
export function useWelcomeTimer(): void {
  const welcoming = useAuthStore((s) => s.welcoming);
  const finishWelcome = useAuthStore((s) => s.finishWelcome);

  useEffect(() => {
    if (!welcoming) return undefined;
    const timer = setTimeout(finishWelcome, WELCOME_DELAY_MS);
    return () => clearTimeout(timer);
  }, [welcoming, finishWelcome]);
}

/** Re-reads the barber's profile, including the moderation state. */
export async function refreshBarberProfile(): Promise<void> {
  const { token } = useAuthStore.getState();
  const { barber } = await getBarberMe();
  // Ignore a late answer if the user signed out or switched accounts meanwhile.
  if (token && useAuthStore.getState().token === token) {
    await useAuthStore.getState().setBarber(barber);
  }
}

/**
 * Keeps the stored state current on launch and on return to the app, so an
 * approval or a suspension takes effect without signing in again.
 */
export function useBarberApprovalSync(): void {
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.role);

  useEffect(() => {
    if (status !== 'authenticated' || role !== 'barber') return undefined;
    const refresh = () => {
      // Offline is fine: the last known state stays until the next try.
      refreshBarberProfile().catch(() => {});
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [status, role]);
}
