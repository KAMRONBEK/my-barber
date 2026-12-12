// Barber moderation state. The server decides who is approved; the app shows a
// waiting screen to everyone else.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { getBarberMe } from './api';
import { useAuthStore, type BarberProfile } from './auth';

/** Accounts created before moderation existed have no status and are approved. */
export function isBarberApproved(barber: BarberProfile | null): boolean {
  return (barber?.approval_status ?? 'approved') === 'approved';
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

/** Push the server sends when an admin decides on the account (see backend/api/services/approvalNotifications.ts). */
export function isApprovalPush(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as Record<string, unknown>).notification_type === 'barber_approval'
  );
}

/**
 * Such a push proves the moderation state just changed, so the profile is read
 * right away instead of at the next poll or the next time the app is opened.
 */
export function onApprovalPush(data: unknown): void {
  const { status, role } = useAuthStore.getState();
  if (!isApprovalPush(data) || status !== 'authenticated' || role !== 'barber') return;
  refreshBarberProfile().catch(() => {});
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
