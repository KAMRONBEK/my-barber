// What a signed-out person sees: a first visit starts with the role and its
// introduction, then sign-up; someone who has had a session goes to sign-in.
// Read once at launch, so screens never flash the other role while loading.

import { create } from 'zustand';
import { getItem, setItem, STORAGE_KEYS } from './storage';
import type { UserRole } from './auth';

export const ONBOARDING_SEEN_KEY = 'hasSeenOnboarding';
const HAS_ACCOUNT_KEY = 'hasAccount';

export type SignedOutHome = '/select-role' | '/(auth)/login' | '/(auth)/signup';

export function signedOutHome(entry: {
  seenOnboarding: boolean;
  hasAccount: boolean;
}): SignedOutHome {
  if (!entry.seenOnboarding) return '/select-role';
  return entry.hasAccount ? '/(auth)/login' : '/(auth)/signup';
}

interface EntryState {
  ready: boolean;
  role: UserRole;
  seenOnboarding: boolean;
  hasAccount: boolean;
  hydrate: () => Promise<void>;
  chooseRole: (role: UserRole) => Promise<void>;
  finishOnboarding: () => Promise<void>;
  /** Called whenever a session starts or ends on this device. */
  rememberAccount: (role?: UserRole) => Promise<void>;
}

export const useEntryStore = create<EntryState>((set) => ({
  ready: false,
  role: 'client',
  seenOnboarding: false,
  hasAccount: false,

  hydrate: async () => {
    const [role, seen, account] = await Promise.all([
      getItem(STORAGE_KEYS.role),
      getItem(ONBOARDING_SEEN_KEY),
      getItem(HAS_ACCOUNT_KEY),
    ]);
    set({
      ready: true,
      role: role === 'barber' ? 'barber' : 'client',
      seenOnboarding: !!seen,
      hasAccount: !!account,
    });
  },

  // The state changes first, so the next screen already knows the answer.
  chooseRole: async (role) => {
    set({ role });
    await setItem(STORAGE_KEYS.role, role);
  },

  finishOnboarding: async () => {
    set({ seenOnboarding: true });
    await setItem(ONBOARDING_SEEN_KEY, '1');
  },

  rememberAccount: async (role) => {
    set({ hasAccount: true, seenOnboarding: true, ...(role ? { role } : {}) });
    await Promise.all([setItem(HAS_ACCOUNT_KEY, '1'), setItem(ONBOARDING_SEEN_KEY, '1')]);
  },
}));
