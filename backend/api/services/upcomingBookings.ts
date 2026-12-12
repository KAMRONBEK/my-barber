import { db, COLLECTIONS } from '../config/database';
import { bookingService } from './bookingService';

/**
 * Cancels every visit still ahead of this account, so the other side is told
 * and nobody waits for a visit that cannot happen.
 */
export async function cancelUpcomingBookings(
  party: 'client' | 'barber',
  id: string,
  reason: string
): Promise<void> {
  const snap = await db
    .getFirestore()
    .collection(COLLECTIONS.BOOKINGS)
    .where(party === 'client' ? 'clientId' : 'barberId', '==', id)
    .get();
  const now = Date.now();

  for (const doc of snap.docs) {
    const timestamp = new Date(doc.data().timestamp as string).getTime();
    if (!(timestamp > now)) continue;
    try {
      await bookingService.cancelBooking(party, id, doc.id, reason);
    } catch (error) {
      // Already finished, cancelled, or a time block: nobody to tell.
      if ((error as Error).message !== 'INVALID_STATE') throw error;
    }
  }
}
