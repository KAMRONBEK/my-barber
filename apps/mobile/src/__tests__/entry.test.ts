import { signedOutHome, useEntryStore } from '../lib/entry';
import { revealDistance } from '../lib/revealContext';
import { useAuthStore, type ClientProfile } from '../lib/auth';
import ru from '../locales/ru/common.json';
import uz from '../locales/uz/common.json';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    getItemAsync: async (key: string) => store.get(key) ?? null,
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const client: ClientProfile = {
  id: 'c1',
  firstName: 'Ali',
  phone: '+998901234567',
} as ClientProfile;

describe('signed-out start', () => {
  it('begins with the role on a first visit', () => {
    expect(signedOutHome({ seenOnboarding: false, hasAccount: false })).toBe('/select-role');
  });

  it('goes to sign-up until there has been an account', () => {
    expect(signedOutHome({ seenOnboarding: true, hasAccount: false })).toBe('/(auth)/signup');
    expect(signedOutHome({ seenOnboarding: true, hasAccount: true })).toBe('/(auth)/login');
  });

  it('remembers the account and role after signing in and out', async () => {
    await useAuthStore.getState().signIn('token', client, 'client');
    await useAuthStore.getState().signOut();
    await useEntryStore.getState().hydrate();
    expect(useEntryStore.getState()).toMatchObject({
      ready: true,
      role: 'client',
      seenOnboarding: true,
      hasAccount: true,
    });
  });

  it('keeps the chosen role for the next launch', async () => {
    await useEntryStore.getState().chooseRole('barber');
    expect(useEntryStore.getState().role).toBe('barber');
    await useEntryStore.getState().hydrate();
    expect(useEntryStore.getState().role).toBe('barber');
  });

  it('has the same introduction texts in both languages', () => {
    const keys = (node: object, prefix = ''): string[] =>
      Object.entries(node).flatMap(([k, v]) =>
        typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
      );
    for (const section of ['onboarding', 'selectRole'] as const) {
      expect(keys(uz[section]).sort()).toEqual(keys(ru[section]).sort());
    }
  });
});

describe('focused field', () => {
  const area = { top: 100, height: 300 };

  it('stays put while it is visible', () => {
    expect(revealDistance({ top: 200, height: 50 }, area, 24)).toBe(0);
  });

  it('scrolls by what is hidden, plus a margin', () => {
    expect(revealDistance({ top: 380, height: 50 }, area, 24)).toBe(54);
  });
});
