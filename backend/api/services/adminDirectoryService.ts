import { db, COLLECTIONS } from '../config/database';
import { firestoreDateToIso } from '../utils/firestoreDates';
import { effectiveBooking, kindOf } from '../utils/bookingRules';
import type { Booking } from '../models/booking';
import type { BookingStatus } from '../models/booking';
import { accountDeletionService } from './accountDeletionService';

/**
 * Read-only views of clients and bookings for the admin panel, plus deleting a
 * client account. Collections are read in full or by a date window and
 * filtered here: a text search or a mix of filters would need composite
 * indexes that have to be deployed by hand, and both lists stay small.
 */

export interface AdminClientRow {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  username: string;
  createdAt?: string;
  bookingsCount: number;
  blocked: boolean;
}

export interface AdminClientPage {
  clients: AdminClientRow[];
  page: number;
  limit: number;
  total: number;
}

export interface AdminBookingRow {
  id: string;
  timestamp: string;
  status: BookingStatus;
  kind: 'booking' | 'walk_in';
  barber: { id: string; name?: string };
  client: { id?: string; name?: string; guest: boolean };
  serviceTotal?: number;
  cancelledBy?: string;
}

export interface AdminBookingPage {
  bookings: AdminBookingRow[];
  page: number;
  limit: number;
  total: number;
}

export const MAX_BOOKING_WINDOW_DAYS = 92;

const nameOf = (p?: { firstName?: string; lastName?: string }) =>
  p
    ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || undefined
    : undefined;

const clampPage = (page: number, limit: number) => ({
  page: Math.max(0, page || 0),
  limit: Math.max(1, Math.min(limit || 20, 100)),
});

export class AdminDirectoryService {
  private firestore = db.getFirestore();

  /** Newest first; `q` matches name, phone or username, ignoring case. */
  async listClients(options: {
    q?: string;
    page: number;
    limit: number;
  }): Promise<AdminClientPage> {
    const { page, limit } = clampPage(options.page, options.limit);
    const needle = options.q?.trim().toLowerCase();

    const snap = await this.firestore.collection(COLLECTIONS.CLIENTS).get();
    const rows = snap.docs
      .map((d: any) => ({ id: d.id, ...d.data() }) as Record<string, any>)
      .filter(
        c =>
          !needle ||
          [`${c.firstName ?? ''} ${c.lastName ?? ''}`, c.phone, c.username]
            .join(' ')
            .toLowerCase()
            .includes(needle)
      )
      .sort((a, b) =>
        (b.createdAt ? firestoreDateToIso(b.createdAt) : '').localeCompare(
          a.createdAt ? firestoreDateToIso(a.createdAt) : ''
        )
      );

    const slice = rows.slice(page * limit, page * limit + limit);
    const clients = await Promise.all(
      slice.map(async c => ({
        id: c.id as string,
        firstName: c.firstName ?? '',
        lastName: c.lastName ?? '',
        phone: c.phone ?? '',
        username: c.username ?? '',
        createdAt: c.createdAt ? firestoreDateToIso(c.createdAt) : undefined,
        bookingsCount: await this.countBookingsOf(c.id),
        blocked: c.blocked === true,
      }))
    );
    return { clients, page, limit, total: rows.length };
  }

  /** The profile and the latest bookings; `null` when there is no such client. */
  async getClient(
    id: string
  ): Promise<{ client: AdminClientRow; bookings: AdminBookingRow[] } | null> {
    const doc = await this.firestore
      .collection(COLLECTIONS.CLIENTS)
      .doc(id)
      .get();
    if (!doc.exists) return null;
    const c = doc.data() as Record<string, any>;

    const snap = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('clientId', '==', id)
      .get();
    const all = snap.docs
      .map((d: any) => ({ id: d.id, ...d.data() }) as Record<string, any>)
      .filter(b => kindOf(b) !== 'time_block')
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

    return {
      client: {
        id,
        firstName: c.firstName ?? '',
        lastName: c.lastName ?? '',
        phone: c.phone ?? '',
        username: c.username ?? '',
        createdAt: c.createdAt ? firestoreDateToIso(c.createdAt) : undefined,
        bookingsCount: all.length,
        blocked: c.blocked === true,
      },
      bookings: await this.toBookingRows(all.slice(0, 20)),
    };
  }

  /**
   * Bookings with a date in `[from, to]`, newest first. Time blocks are not
   * bookings and are left out. The window keeps the read bounded.
   */
  async listBookings(options: {
    from: string;
    to: string;
    status?: BookingStatus;
    barberId?: string;
    clientId?: string;
    page: number;
    limit: number;
  }): Promise<AdminBookingPage> {
    const { page, limit } = clampPage(options.page, options.limit);

    const snap = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('timestamp', '>=', options.from)
      .where('timestamp', '<=', options.to)
      .get();

    const now = Date.now();
    const rows = snap.docs
      .map((d: any) => ({ id: d.id, ...d.data() }) as Record<string, any>)
      .filter(b => kindOf(b) !== 'time_block')
      .filter(b => !options.barberId || b.barberId === options.barberId)
      .filter(b => !options.clientId || b.clientId === options.clientId)
      .filter(
        b =>
          !options.status ||
          effectiveBooking(b as Booking, now).status === options.status
      )
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

    return {
      bookings: await this.toBookingRows(
        rows.slice(page * limit, page * limit + limit)
      ),
      page,
      limit,
      total: rows.length,
    };
  }

  /** Returns false when the client does not exist. */
  async setClientBlocked(
    id: string,
    blocked: boolean,
    by?: string
  ): Promise<boolean> {
    const ref = this.firestore.collection(COLLECTIONS.CLIENTS).doc(id);
    if (!(await ref.get()).exists) return false;
    await ref.update(
      blocked
        ? { blocked: true, blockedAt: new Date(), blockedBy: by ?? null }
        : { blocked: false, blockedAt: null, blockedBy: null }
    );
    return true;
  }

  /** Returns false when the client does not exist. */
  async deleteClient(id: string): Promise<boolean> {
    const doc = await this.firestore
      .collection(COLLECTIONS.CLIENTS)
      .doc(id)
      .get();
    if (!doc.exists) return false;
    await accountDeletionService.deleteAccount('client', id);
    return true;
  }

  private async countBookingsOf(clientId: string): Promise<number> {
    const snap = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('clientId', '==', clientId)
      .count()
      .get();
    return snap.data().count;
  }

  private async toBookingRows(
    rows: Record<string, any>[]
  ): Promise<AdminBookingRow[]> {
    const names = new Map<string, Promise<string | undefined>>();
    const nameFor = (collection: string, id?: string) => {
      if (!id) return Promise.resolve(undefined);
      const key = `${collection}:${id}`;
      if (!names.has(key)) {
        names.set(
          key,
          this.firestore
            .collection(collection)
            .doc(id)
            .get()
            .then((d: any) => (d.exists ? nameOf(d.data()) : undefined))
            .catch(() => undefined)
        );
      }
      return names.get(key)!;
    };

    const now = Date.now();
    return Promise.all(
      rows.map(async b => {
        const kind = kindOf(b) === 'walk_in' ? 'walk_in' : 'booking';
        const guest = kind === 'walk_in';
        const [barberName, clientName] = await Promise.all([
          nameFor(COLLECTIONS.BARBERS, b.barberId),
          guest
            ? Promise.resolve(b.guestName)
            : nameFor(COLLECTIONS.CLIENTS, b.clientId),
        ]);
        return {
          id: b.id as string,
          timestamp: effectiveBooking(b as Booking, now).timestamp,
          status: effectiveBooking(b as Booking, now).status,
          kind,
          barber: { id: b.barberId, name: barberName },
          client: {
            id: guest ? undefined : b.clientId,
            name: clientName,
            guest,
          },
          serviceTotal: b.serviceTotal ?? undefined,
          cancelledBy: b.cancelledBy ?? undefined,
        };
      })
    );
  }
}

export const adminDirectoryService = new AdminDirectoryService();
