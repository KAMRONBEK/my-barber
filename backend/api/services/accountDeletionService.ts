import type { DocumentReference } from 'firebase-admin/firestore';
import { db, COLLECTIONS } from '../config/database';
import { logger } from '../utils/logger';
import { bookingService } from './bookingService';
import { fileStorageService } from './fileStorage';

export type AccountKind = 'client' | 'barber';

const BATCH_SIZE = 400;

/**
 * Removes an account and the personal data attached to it.
 *
 * What goes: the profile, its photos, the username lock, saved barbers,
 * notifications, blocks and the reviews the person wrote (or, for a barber,
 * received). Upcoming bookings are cancelled first so the other side is told.
 *
 * What stays: finished bookings, because the other side keeps them in their
 * history and earnings, and reports, which moderators may still need. Both
 * lose the link to a profile, so no name can be shown for them.
 */
export class AccountDeletionServiceClass {
  private firestore = db.getFirestore();

  async deleteAccount(kind: AccountKind, id: string): Promise<void> {
    const users = this.firestore.collection(
      kind === 'client' ? COLLECTIONS.CLIENTS : COLLECTIONS.BARBERS
    );
    const snap = await users.doc(id).get();
    if (!snap.exists) return;
    const profile = snap.data() as {
      username?: string;
      avatar?: string;
      images?: string[];
    };

    await this.cancelUpcomingBookings(kind, id);

    if (kind === 'client') {
      await this.deleteReviewsWrittenBy(id);
      await this.deleteWhere(COLLECTIONS.FAVORITES, 'clientId', id);
    } else {
      await this.deleteWhere(COLLECTIONS.REVIEWS, 'barberId', id);
      await this.deleteWhere(COLLECTIONS.FAVORITES, 'barberId', id);
    }
    await this.deleteWhere(COLLECTIONS.NOTIFICATIONS, 'recipientId', id);
    await this.deleteWhere(COLLECTIONS.BLOCKS, 'blockerId', id);
    await this.deleteWhere(COLLECTIONS.BLOCKS, 'blockedId', id);

    await this.deleteFiles([profile.avatar, ...(profile.images ?? [])]);

    // The profile goes last: if anything above fails, the person can sign in
    // and try again.
    const batch = this.firestore.batch();
    if (profile.username) {
      batch.delete(
        this.firestore
          .collection(COLLECTIONS.USERNAMES)
          .doc(`${kind}:${encodeURIComponent(profile.username)}`)
      );
    }
    batch.delete(users.doc(id));
    await batch.commit();

    logger.info('Account deleted', { kind, id });
  }

  private async cancelUpcomingBookings(
    kind: AccountKind,
    id: string
  ): Promise<void> {
    const snap = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where(kind === 'client' ? 'clientId' : 'barberId', '==', id)
      .get();
    const now = Date.now();

    for (const doc of snap.docs) {
      const timestamp = new Date(doc.data().timestamp as string).getTime();
      if (!(timestamp > now)) continue;
      try {
        await bookingService.cancelBooking(kind, id, doc.id, 'account_deleted');
      } catch (error) {
        // Already finished or cancelled: nothing to tell anyone.
        if ((error as Error).message !== 'INVALID_STATE') throw error;
      }
    }
  }

  /** Each deleted review also leaves the barber's rating. */
  private async deleteReviewsWrittenBy(clientId: string): Promise<void> {
    const reviews = await this.firestore
      .collection(COLLECTIONS.REVIEWS)
      .where('clientId', '==', clientId)
      .get();

    for (const review of reviews.docs) {
      const { barberId, rating } = review.data() as {
        barberId: string;
        rating: number;
      };
      const barberRef = this.firestore
        .collection(COLLECTIONS.BARBERS)
        .doc(barberId);

      await this.firestore.runTransaction(async tx => {
        const barber = await tx.get(barberRef);
        if (barber.exists) {
          const { ratingAverage = 0, ratingCount = 0 } = barber.data() as {
            ratingAverage?: number;
            ratingCount?: number;
          };
          const count = Math.max(ratingCount - 1, 0);
          const average =
            count === 0 ? 0 : (ratingAverage * ratingCount - rating) / count;
          tx.update(barberRef, {
            ratingAverage: Math.round(average * 10) / 10,
            ratingCount: count,
            updatedAt: new Date(),
          });
        }
        tx.delete(review.ref);
      });
    }
  }

  private async deleteWhere(
    collection: string,
    field: string,
    value: string
  ): Promise<void> {
    const snap = await this.firestore
      .collection(collection)
      .where(field, '==', value)
      .get();
    const refs: DocumentReference[] = snap.docs.map(d => d.ref);

    for (let i = 0; i < refs.length; i += BATCH_SIZE) {
      const batch = this.firestore.batch();
      refs.slice(i, i + BATCH_SIZE).forEach(ref => batch.delete(ref));
      await batch.commit();
    }
  }

  /** A file that cannot be removed does not stop the account from going. */
  private async deleteFiles(refs: Array<string | undefined>): Promise<void> {
    for (const ref of refs) {
      if (!ref) continue;
      try {
        await fileStorageService.deleteStoredReference(ref);
      } catch (error) {
        logger.warn('Could not delete a file of a deleted account', {
          ref,
          error,
        });
      }
    }
  }
}

export const accountDeletionService = new AccountDeletionServiceClass();
