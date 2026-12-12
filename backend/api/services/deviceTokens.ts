import { FieldValue } from 'firebase-admin/firestore';
import { db, COLLECTIONS } from '../config/database';

/**
 * One phone, one account: a push token now registered by `owner` is taken off
 * every other client and barber, so the next person to sign in on a shared
 * phone never gets the previous account's pushes.
 */
export async function claimDeviceToken(
  token: string,
  owner: { collection: string; id: string }
): Promise<void> {
  const firestore = db.getFirestore();
  const now = new Date();
  for (const collection of [COLLECTIONS.CLIENTS, COLLECTIONS.BARBERS]) {
    const holders = await firestore
      .collection(collection)
      .where('deviceId', '==', token)
      .get();
    for (const doc of holders.docs) {
      if (collection === owner.collection && doc.id === owner.id) continue;
      await doc.ref.update({ deviceId: FieldValue.delete(), updatedAt: now });
    }
  }
}
