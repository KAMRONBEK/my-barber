import { QueryClient } from '@tanstack/react-query';
import {
  MAX_AGE_MS,
  restoreQueryCache,
  startQueryCachePersist,
  type CacheStore,
} from '../lib/queryPersist';

function memoryStore(initial: string | null = null): CacheStore & { text: string | null } {
  const store = {
    text: initial,
    read: async () => store.text,
    write: async (text: string) => {
      store.text = text;
    },
  };
  return store;
}

const BARBERS = [{ id: 'b1', firstName: 'Jasur' }];

async function saved(): Promise<string> {
  jest.useFakeTimers();
  const store = memoryStore();
  const client = new QueryClient();
  const stop = startQueryCachePersist(client, store, 100);
  client.setQueryData(['barbers'], BARBERS);
  client.setQueryData(['me'], { phone: '+998000000000' });
  client.setQueryData(['bookings', 'b1', '2026-12-03'], [{ id: 'x' }]);
  jest.advanceTimersByTime(150);
  stop();
  jest.useRealTimers();
  return store.text as string;
}

describe('query cache on disk', () => {
  it('writes the public barber list and nothing personal', async () => {
    const text = await saved();
    const keys = JSON.parse(text).state.queries.map((q: { queryKey: string[] }) => q.queryKey[0]);
    expect(keys).toEqual(['barbers']);
  });

  it('puts the barber list back in a fresh client', async () => {
    const text = await saved();
    const client = new QueryClient();
    expect(await restoreQueryCache(client, memoryStore(text))).toBe(true);
    expect(client.getQueryData(['barbers'])).toEqual(BARBERS);
    expect(client.getQueryData(['me'])).toBeUndefined();
  });

  it('ignores a file that is too old', async () => {
    const text = await saved();
    const client = new QueryClient();
    const later = Date.now() + MAX_AGE_MS + 1000;
    expect(await restoreQueryCache(client, memoryStore(text), later)).toBe(false);
    expect(client.getQueryData(['barbers'])).toBeUndefined();
  });

  it('ignores a file from another version and a broken file', async () => {
    const text = await saved();
    const other = JSON.stringify({ ...JSON.parse(text), version: 99 });
    const client = new QueryClient();
    expect(await restoreQueryCache(client, memoryStore(other))).toBe(false);
    expect(await restoreQueryCache(client, memoryStore('{not json'))).toBe(false);
    expect(await restoreQueryCache(client, memoryStore(null))).toBe(false);
  });

  it('does not write until the list has settled for a moment', async () => {
    jest.useFakeTimers();
    const store = memoryStore();
    const writes = jest.spyOn(store, 'write');
    const client = new QueryClient();
    const stop = startQueryCachePersist(client, store, 100);
    client.setQueryData(['barbers'], BARBERS);
    client.setQueryData(['barbers'], [...BARBERS, { id: 'b2' }]);
    expect(writes).not.toHaveBeenCalled();
    jest.advanceTimersByTime(150);
    expect(writes).toHaveBeenCalledTimes(1);
    stop();
    jest.useRealTimers();
  });
});
