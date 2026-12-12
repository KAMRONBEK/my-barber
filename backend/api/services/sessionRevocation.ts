import { db, COLLECTIONS } from '../config/database';

type Kind = 'barber' | 'client';

/** Spares a read per request. Another instance learns of a change this late. */
const TTL_MS = process.env.NODE_ENV === 'test' ? 0 : 60_000;
const cache = new Map<string, { at: number; value: string | undefined }>();

export async function passwordChangedAt(
  kind: Kind,
  id: string
): Promise<string | undefined> {
  const key = `${kind}:${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const doc = await db
    .getFirestore()
    .collection(kind === 'barber' ? COLLECTIONS.BARBERS : COLLECTIONS.CLIENTS)
    .doc(id)
    .get();
  const value = doc.data()?.passwordChangedAt as string | undefined;
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function forgetPasswordStamp(kind: Kind, id: string): void {
  cache.delete(`${kind}:${id}`);
}
