'use client';

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { api, ApiError } from '@/lib/api';

const KEY = 'my-barber-admin-session';

interface Session {
  token: string;
  name: string;
}

interface AuthValue {
  /** `undefined` until the stored session was read, `null` when signed out. */
  session: Session | null | undefined;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => void;
}

const Ctx = createContext<AuthValue | null>(null);

const CHANGED = 'my-barber-admin-session-changed';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function store(next: Session | null) {
  if (next) localStorage.setItem(KEY, JSON.stringify(next));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGED));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // `undefined` on the server and during hydration, then what is stored.
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY),
    () => undefined,
  );
  const session = useMemo<Session | null | undefined>(() => {
    if (raw === undefined) return undefined;
    try {
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }, [raw]);

  const signIn = useCallback(async (username: string, password: string) => {
    const { token, barber } = await api.login(username.trim(), password);
    // The login works for any account; only an allow-listed one gets past the admin routes.
    try {
      await api.stats(token);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 401)) {
        throw new ApiError('This account is not an administrator', e.status);
      }
      throw e;
    }
    const next = { token, name: `${barber.firstName} ${barber.lastName}`.trim() };
    store(next);
  }, []);

  const signOut = useCallback(() => {
    store(null);
  }, []);

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/**
 * Runs an admin call with the stored token. An answer of 401 means the token
 * expired, so the session ends and the guard sends the user to the sign-in page.
 */
export function useAdminCall() {
  const { session, signOut } = useAuth();
  const token = session?.token;
  return useCallback(
    async <T,>(call: (token: string) => Promise<T>): Promise<T> => {
      if (!token) throw new ApiError('Not signed in', 401);
      try {
        return await call(token);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) signOut();
        throw e;
      }
    },
    [token, signOut],
  );
}
