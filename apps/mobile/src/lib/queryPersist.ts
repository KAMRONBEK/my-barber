// Keeps a few public lists on disk so a cold start shows them at once and the
// refresh replaces them quietly. Personal data (bookings, profile) is never
// written: only the query roots listed in PERSISTED_ROOTS.

import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';

export interface CacheStore {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

/** The first part of a query key. The barber list is the same for every visitor. */
const PERSISTED_ROOTS: readonly string[] = ['barbers'];
/** Older than this is dropped, not shown. */
export const MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Bump when the shape of a persisted list changes. */
const VERSION = 1;

interface Saved {
  version: number;
  savedAt: number;
  state: ReturnType<typeof dehydrate>;
}

/** Puts what was saved back into the client. Never throws: a bad file is just ignored. */
export async function restoreQueryCache(
  client: QueryClient,
  store: CacheStore,
  now: number = Date.now(),
): Promise<boolean> {
  try {
    const text = await store.read();
    if (!text) return false;
    const saved = JSON.parse(text) as Saved;
    if (saved.version !== VERSION || now - saved.savedAt > MAX_AGE_MS) return false;
    hydrate(client, saved.state);
    return true;
  } catch {
    return false;
  }
}

/** Writes the persisted lists a moment after they change. Returns a function that stops it. */
export function startQueryCachePersist(
  client: QueryClient,
  store: CacheStore,
  delayMs = 2000,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    timer = undefined;
    const state = dehydrate(client, {
      shouldDehydrateQuery: (query) =>
        query.state.status === 'success' && PERSISTED_ROOTS.includes(String(query.queryKey[0])),
    });
    if (state.queries.length === 0) return;
    const saved: Saved = { version: VERSION, savedAt: Date.now(), state };
    void store.write(JSON.stringify(saved)).catch(() => {});
  };

  const stop = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated') return;
    if (!PERSISTED_ROOTS.includes(String(event.query.queryKey[0]))) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(save, delayMs);
  });

  return () => {
    stop();
    if (timer) clearTimeout(timer);
  };
}
