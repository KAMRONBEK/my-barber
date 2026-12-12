import { bookedService, snapshotOf } from '../utils/bookedService';
import {
  FieldValue,
  QueryDocumentSnapshot,
  Transaction,
} from 'firebase-admin/firestore';
import { db, COLLECTIONS } from '../config/database';
import {
  CancellationParty,
  Booking,
  BookingContract,
  BookingCreateRequest,
  BookingKind,
  BookingResponse,
  BookingStatus,
} from '../models/booking';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import { blockService } from './blockService';
import {
  bookingResponseToContract,
  normalizeBookingStatus,
} from '../utils/bookingContract';
import { resolveMediaRefForApi } from './fileStorage';
import { BookingError } from '../utils/bookingErrors';
import {
  CLIENT_RESCHEDULE_CUTOFF_HOURS,
  CLIENT_RESCHEDULE_LIMIT,
} from '../utils/rescheduleRules';
import {
  EXPIRED_REASON,
  type EffectiveBooking,
  bookingDurationMinutes,
  effectiveBooking,
  fitsWorkingHours,
  isDayOff,
  isExpiredRequest,
  isTimeBlock,
  kindOf,
  occupiesSlot,
} from '../utils/bookingRules';
import { isPublicBarber } from '../utils/barberVisibility';

const HOUR_MS = 60 * 60_000;
/** Unanswered requests a client may have at once: with one barber, and in all. */
const PENDING_PER_BARBER = 2;
const PENDING_PER_CLIENT = 5;
/** Allows for clock drift between the phone and the server. */
const PAST_GRACE_MS = 60_000;

/**
 * Parse a requested start time into the stored UTC form. A value without a
 * timezone is Tashkent wall-clock time.
 */
export function parseStartTime(input: string, allowPast = false): string {
  const hasTime = /T\d{2}/.test(input);
  const hasZone = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(input);
  const date = new Date(hasZone ? input : `${input}+05:00`);
  if (!hasTime || Number.isNaN(date.getTime())) {
    throw new BookingError('INVALID_TIME');
  }
  if (!allowPast && date.getTime() < Date.now() - PAST_GRACE_MS) {
    throw new BookingError('PAST_TIME');
  }
  return date.toISOString();
}

export interface BusyInterval {
  id: string;
  start: number;
  end: number;
  kind: BookingKind;
}

/** The longest a booking request waits for its notifications. */
export const NOTIFICATION_WAIT_MS = 4000;

export class BookingServiceClass {
  private firestore = db.getFirestore();

  private async computeServiceTotal(bookingId: string): Promise<number> {
    const servicesSnapshot = await this.firestore
      .collection(COLLECTIONS.BOOKING_SERVICES)
      .where('bookingId', '==', bookingId)
      .get();

    let total = 0;
    for (const serviceDoc of servicesSnapshot.docs) {
      const row = serviceDoc.data();
      const serviceDetails = await this.firestore
        .collection(COLLECTIONS.BARBER_SERVICES)
        .doc(row.serviceId)
        .get();
      total += bookedService(row, serviceDetails.data())?.price ?? 0;
    }
    return total;
  }

  private async serviceRowsOfBooking(
    tx: Transaction,
    bookingId: string
  ): Promise<Array<{ durationMinutes?: number }>> {
    const links = await tx.get(
      this.firestore
        .collection(COLLECTIONS.BOOKING_SERVICES)
        .where('bookingId', '==', bookingId)
    );
    const rows: Array<{ durationMinutes?: number }> = [];
    for (const link of links.docs) {
      const service = await tx.get(
        this.firestore
          .collection(COLLECTIONS.BARBER_SERVICES)
          .doc(link.data().serviceId)
      );
      rows.push(bookedService(link.data(), service.data()) ?? {});
    }
    return rows;
  }

  /**
   * Every booking and time block of the barber that still takes up time and
   * starts before `endMs`, with the interval it takes. Reads a wider window
   * than asked for so an earlier one that runs into the range is seen.
   */
  async loadBusyIntervals(
    tx: Transaction,
    barberId: string,
    startMs: number,
    endMs: number,
    ignoreBookingId?: string
  ): Promise<BusyInterval[]> {
    const nearby = await tx.get(
      this.firestore
        .collection(COLLECTIONS.BOOKINGS)
        .where('barberId', '==', barberId)
        .where(
          'timestamp',
          '>=',
          new Date(startMs - 48 * HOUR_MS).toISOString()
        )
        .where('timestamp', '<', new Date(endMs + 24 * HOUR_MS).toISOString())
    );
    // A booking whose client asked for another time still holds the old one,
    // which the time query above does not find.
    const moving = await tx.get(this.openReschedulesQuery(barberId));

    const busy: BusyInterval[] = [];
    const seen = new Set<string>();
    for (const doc of [...nearby.docs, ...moving.docs]) {
      if (doc.id === ignoreBookingId || seen.has(doc.id)) continue;
      seen.add(doc.id);
      const other = doc.data() as Booking;
      const now = effectiveBooking(other);
      if (!occupiesSlot(now.status)) continue;
      const minutes = isTimeBlock(other)
        ? bookingDurationMinutes([{ durationMinutes: other.durationMinutes }])
        : bookingDurationMinutes(await this.serviceRowsOfBooking(tx, doc.id));
      for (const at of [now.timestamp, now.heldTimestamp]) {
        if (!at) continue;
        const otherStart = new Date(at).getTime();
        const otherEnd = otherStart + minutes * 60_000;
        if (otherStart < endMs && otherEnd > startMs) {
          busy.push({
            id: doc.id,
            start: otherStart,
            end: otherEnd,
            kind: kindOf(other),
          });
        }
      }
    }
    return busy;
  }

  /** The barber's bookings with a client's move request stored on them. */
  openReschedulesQuery(barberId: string) {
    return this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', barberId)
      .where('rescheduleOpen', '==', true);
  }

  /** Throws when the barber already has a booking overlapping this interval. */
  async assertSlotFree(
    tx: Transaction,
    barberId: string,
    timestamp: string,
    durationMinutes: number,
    ignoreBookingId?: string
  ): Promise<void> {
    const start = new Date(timestamp).getTime();
    const busy = await this.loadBusyIntervals(
      tx,
      barberId,
      start,
      start + durationMinutes * 60_000,
      ignoreBookingId
    );
    if (busy.length > 0) throw new BookingError('SLOT_TAKEN');
  }

  /** The unanswered request this one repeats, or null. */
  private async sameRequest(
    tx: Transaction,
    { clientId, requestKey }: BookingCreateRequest
  ): Promise<string | null> {
    if (!requestKey) return null;
    const rows = await tx.get(
      this.firestore
        .collection(COLLECTIONS.BOOKINGS)
        .where('clientId', '==', clientId)
        .where('status', '==', 'pending_confirmation')
    );
    const match = rows.docs.find(
      doc => (doc.data() as Booking).requestKey === requestKey
    );
    return match?.id ?? null;
  }

  /**
   * Every unanswered request holds a slot, so one account cannot fill a
   * calendar with them.
   */
  private async assertRequestsLeft(
    tx: Transaction,
    clientId: string,
    barberId: string
  ): Promise<void> {
    const rows = await tx.get(
      this.firestore
        .collection(COLLECTIONS.BOOKINGS)
        .where('clientId', '==', clientId)
        .where('status', '==', 'pending_confirmation')
    );
    const waiting = rows.docs
      .map(doc => doc.data() as Booking)
      .filter(row => effectiveBooking(row).status === 'pending_confirmation');
    const withBarber = waiting.filter(row => row.barberId === barberId);
    if (
      waiting.length >= PENDING_PER_CLIENT ||
      withBarber.length >= PENDING_PER_BARBER
    ) {
      throw new BookingError('TOO_MANY_REQUESTS');
    }
  }

  /** A blocked client keeps their data but cannot take barbers' time. */
  private async assertClientNotBlocked(clientId: string): Promise<void> {
    const doc = await this.firestore
      .collection(COLLECTIONS.CLIENTS)
      .doc(clientId)
      .get();
    if (doc.exists && doc.data()?.blocked === true) {
      throw new BookingError('ACCOUNT_BLOCKED');
    }
  }

  async createBooking(bookingData: BookingCreateRequest): Promise<string> {
    try {
      await this.assertClientNotBlocked(bookingData.clientId);
      const blocked = await blockService.isBlockedBetween(
        bookingData.clientId,
        bookingData.barberId
      );
      if (blocked) {
        throw new Error('BLOCKED');
      }

      const timestamp = parseStartTime(bookingData.timestamp);
      let bookingId = uuidv4();
      let repeated = false;
      const { barberId, clientId, serviceIds } = bookingData;

      // The per-barber lock document makes concurrent requests conflict, so two
      // clients cannot both pass the overlap check.
      await this.firestore.runTransaction(async tx => {
        const lockRef = this.firestore
          .collection(COLLECTIONS.BOOKING_LOCKS)
          .doc(barberId);
        await tx.get(lockRef);

        const barber = await tx.get(
          this.firestore.collection(COLLECTIONS.BARBERS).doc(barberId)
        );
        const barberData = barber.data();
        if (!barber.exists || !isPublicBarber(barberData ?? {})) {
          throw new BookingError('BARBER_NOT_AVAILABLE');
        }

        const services: Array<{ durationMinutes?: number }> = [];
        for (const serviceId of serviceIds) {
          const service = await tx.get(
            this.firestore
              .collection(COLLECTIONS.BARBER_SERVICES)
              .doc(serviceId)
          );
          const data = service.data();
          if (
            !service.exists ||
            data?.barberId !== barberId ||
            data?.isActive === false
          ) {
            throw new BookingError('INVALID_SERVICES');
          }
          services.push(data);
        }

        const duration = bookingDurationMinutes(services);
        if (isDayOff(timestamp, barberData?.daysOff)) {
          throw new BookingError('DAY_OFF');
        }
        if (!fitsWorkingHours(timestamp, duration, barberData?.workingHours)) {
          throw new BookingError('OUTSIDE_WORKING_HOURS');
        }
        // The app retries when an answer is lost: the same request again is
        // the booking already made, not a taken slot.
        const same = await this.sameRequest(tx, bookingData);
        if (same) {
          bookingId = same;
          repeated = true;
          return;
        }
        await this.assertSlotFree(tx, barberId, timestamp, duration);
        await this.assertRequestsLeft(tx, clientId, barberId);

        const booking: Booking = {
          id: bookingId,
          barberId,
          clientId,
          timestamp,
          ...(bookingData.requestKey
            ? { requestKey: bookingData.requestKey }
            : {}),
          status: 'pending_confirmation',
          declineReason: null,
          cancellationReason: null,
          previousTimestamp: null,
          cancelledBy: null,
          completedAt: null,
          serviceTotal: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        tx.set(
          this.firestore.collection(COLLECTIONS.BOOKINGS).doc(bookingId),
          booking
        );
        for (const [index, serviceId] of serviceIds.entries()) {
          const joinId = uuidv4();
          tx.set(
            this.firestore.collection(COLLECTIONS.BOOKING_SERVICES).doc(joinId),
            { id: joinId, bookingId, serviceId, ...snapshotOf(services[index]) }
          );
        }
        tx.set(lockRef, { updatedAt: new Date() });
      });

      if (repeated) return bookingId;

      await this.settleLifecycleNotifications('booking_created', bookingId);

      logger.info('Booking created successfully', {
        bookingId,
        serviceCount: serviceIds.length,
      });
      return bookingId;
    } catch (error) {
      logger.error('Error creating booking:', error);
      throw error;
    }
  }

  private async dispatchBookingLifecycleNotifications(
    kind: string,
    bookingId: string,
    extra?: Record<string, unknown>
  ): Promise<void> {
    try {
      const bookingRow = await this.getBookingById(bookingId);
      // Nobody to tell: a walk-in or a time block has no client account.
      if (!bookingRow || !bookingRow.clientId) return;
      const snap = {
        id: bookingRow.id,
        barberId: bookingRow.barberId,
        clientId: bookingRow.clientId,
        timestamp: bookingRow.timestamp,
      };
      const { notificationInboxService } =
        await import('./notificationInboxService');
      const { notificationService } = await import('./notificationService');
      await notificationInboxService.applyLifecycleToInbox(kind, snap, extra);
      await notificationService.notifyBookingLifecyclePush(kind, snap, extra);
    } catch (e) {
      logger.warn('Booking lifecycle notifications skipped', {
        kind,
        bookingId,
        e,
      });
    }
  }

  /**
   * Sends the notifications before the request answers. On Vercel the function
   * is frozen once the response is sent, so a push started "in the background"
   * is often never sent at all. The wait is capped so a slow Expo cannot hold up
   * the booking, and a failed push never fails it.
   */
  private async settleLifecycleNotifications(
    kind: string,
    bookingId: string,
    extra?: Record<string, unknown>
  ): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.dispatchBookingLifecycleNotifications(kind, bookingId, extra),
        new Promise<void>(resolve => {
          timer = setTimeout(resolve, NOTIFICATION_WAIT_MS);
        }),
      ]);
    } catch {
      // Already logged inside; the booking itself went through.
    } finally {
      clearTimeout(timer);
    }
  }

  async getBookingById(id: string): Promise<BookingResponse | null> {
    try {
      const doc = await this.firestore
        .collection(COLLECTIONS.BOOKINGS)
        .doc(id)
        .get();

      if (!doc.exists) {
        return null;
      }

      const bookingData = { id: doc.id, ...doc.data() } as Booking;

      // Walk-ins and time blocks have no client account.
      const clientData = bookingData.clientId
        ? (
            await this.firestore
              .collection(COLLECTIONS.CLIENTS)
              .doc(bookingData.clientId)
              .get()
          ).data()
        : undefined;

      const servicesSnapshot = await this.firestore
        .collection(COLLECTIONS.BOOKING_SERVICES)
        .where('bookingId', '==', id)
        .get();

      const services = [];
      for (const serviceDoc of servicesSnapshot.docs) {
        const row = serviceDoc.data();
        const serviceDetails = await this.firestore
          .collection(COLLECTIONS.BARBER_SERVICES)
          .doc(row.serviceId)
          .get();

        const service = serviceDetails.data();
        const booked = bookedService(row, service);
        if (booked) {
          services.push({
            id: service?.id ?? row.serviceId,
            barberId: service?.barberId ?? bookingData.barberId,
            name: booked.name ?? '',
            price: booked.price ?? 0,
            durationMinutes: booked.durationMinutes,
          });
        }
      }

      const now = effectiveBooking(bookingData);
      const expired =
        !now.rescheduleLapsed &&
        isExpiredRequest(bookingData.status, bookingData.timestamp);
      const status = now.status;

      const clientAvatar = clientData
        ? await resolveMediaRefForApi(clientData.avatar)
        : undefined;

      return {
        id: bookingData.id,
        barberId: bookingData.barberId,
        clientId: bookingData.clientId,
        client: clientData
          ? {
              id: clientData.id,
              username: clientData.username,
              firstName: clientData.firstName,
              lastName: clientData.lastName,
              phone: clientData.phone,
              avatar: clientAvatar,
            }
          : undefined,
        services,
        timestamp: now.timestamp,
        status,
        declineReason: bookingData.declineReason ?? null,
        cancellationReason:
          bookingData.cancellationReason ?? (expired ? EXPIRED_REASON : null),
        previousTimestamp: now.rescheduleLapsed
          ? null
          : (bookingData.previousTimestamp ?? null),
        clientRescheduleCount: bookingData.clientRescheduleCount ?? 0,
        cancelledBy: bookingData.cancelledBy ?? null,
        completedAt: bookingData.completedAt ?? null,
        clientArrivalResponse: bookingData.clientArrivalResponse ?? null,
        clientArrivalConfirmedAt: bookingData.clientArrivalConfirmedAt ?? null,
        barberArrivalResponse: bookingData.barberArrivalResponse ?? null,
        barberArrivalConfirmedAt: bookingData.barberArrivalConfirmedAt ?? null,
        ...(bookingData.kind ? { kind: bookingData.kind } : {}),
        ...(bookingData.guestName ? { guestName: bookingData.guestName } : {}),
        ...(bookingData.note ? { note: bookingData.note } : {}),
        updatedAt: bookingData.updatedAt,
      };
    } catch (error) {
      logger.error('Error getting booking by ID:', error);
      throw error;
    }
  }

  private activeForCancelOrReschedule(status: BookingStatus): boolean {
    return (
      status === 'pending_confirmation' ||
      status === 'confirmed' ||
      status === 'rescheduled'
    );
  }

  private isActiveForArrival(status: BookingStatus): boolean {
    return status === 'confirmed' || status === 'rescheduled';
  }

  private assertStarted(timestamp: string): void {
    if (new Date(timestamp).getTime() > Date.now()) {
      throw new BookingError('NOT_STARTED');
    }
  }

  private bookingRef(bookingId: string) {
    return this.firestore.collection(COLLECTIONS.BOOKINGS).doc(bookingId);
  }

  /**
   * Reads the booking inside the transaction, so a status change made by the
   * other side a moment ago is seen and the check below runs on it. Null when
   * the booking is missing or belongs to someone else.
   */
  private async readVisit(
    tx: Transaction,
    bookingId: string,
    party: CancellationParty,
    userId: string
  ): Promise<{ row: Booking; now: EffectiveBooking } | null> {
    const snap = await tx.get(this.bookingRef(bookingId));
    if (!snap.exists) return null;
    const row = { id: snap.id, ...snap.data() } as Booking;
    if (party === 'barber' && row.barberId !== userId) return null;
    if (party === 'client' && row.clientId !== userId) return null;
    // A time block is not a visit: it has no status flow of its own.
    if (isTimeBlock(row)) throw new Error('INVALID_STATE');
    return { row, now: effectiveBooking(row) };
  }

  /**
   * Fields that close a move request. A request the barber let lapse is
   * written back to the old time, as it already reads.
   */
  private closeReschedule(now: EffectiveBooking): Partial<Booking> {
    return {
      rescheduleFromStatus: FieldValue.delete() as never,
      rescheduleOpen: FieldValue.delete() as never,
      ...(now.rescheduleLapsed
        ? { timestamp: now.timestamp, previousTimestamp: null }
        : {}),
    };
  }

  async patchBarberBookingStatus(
    barberId: string,
    bookingId: string,
    status: 'confirmed' | 'declined',
    reason: string | null
  ): Promise<BookingResponse | null> {
    let kind: string =
      status === 'confirmed' ? 'booking_confirmed' : 'booking_declined';
    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, 'barber', barberId);
      if (!visit) return false;
      const { row, now } = visit;
      if (now.status !== 'pending_confirmation') {
        throw new Error('INVALID_STATE');
      }
      const moveRequest = now.heldTimestamp !== null;
      let patch: Partial<Booking>;
      if (status === 'confirmed') {
        patch = moveRequest
          ? {
              status: 'rescheduled',
              declineReason: null,
              ...this.closeReschedule(now),
            }
          : { status: 'confirmed', declineReason: null };
      } else if (moveRequest) {
        // Declining a new time keeps the booking the client already had.
        kind = 'booking_reschedule_declined';
        patch = {
          status: row.rescheduleFromStatus ?? 'confirmed',
          timestamp: now.heldTimestamp!,
          previousTimestamp: null,
          declineReason: reason ?? null,
          ...this.closeReschedule(now),
        };
      } else {
        patch = {
          status: 'declined',
          declineReason: reason ?? null,
          cancellationReason: reason ?? null,
        };
      }
      tx.update(this.bookingRef(bookingId), {
        ...patch,
        updatedAt: new Date(),
      });
      return true;
    });
    if (!found) return null;

    await this.settleLifecycleNotifications(kind, bookingId);
    return this.getBookingById(bookingId);
  }

  async cancelBooking(
    party: CancellationParty,
    userId: string,
    bookingId: string,
    reason: string | null
  ): Promise<BookingResponse | null> {
    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, party, userId);
      if (!visit) return false;
      const { now } = visit;
      if (!this.activeForCancelOrReschedule(now.status)) {
        throw new Error('INVALID_STATE');
      }
      // A client cancels before the visit starts; after that it is the
      // barber's to mark as done or missed.
      if (
        party === 'client' &&
        new Date(now.timestamp).getTime() <= Date.now()
      ) {
        throw new Error('INVALID_STATE');
      }
      tx.update(this.bookingRef(bookingId), {
        status: 'cancelled',
        cancellationReason: reason ?? null,
        cancelledBy: party,
        ...this.closeReschedule(now),
        updatedAt: new Date(),
      });
      return true;
    });
    if (!found) return null;

    await this.settleLifecycleNotifications('booking_cancelled', bookingId, {
      cancelled_by: party,
    });
    return this.getBookingById(bookingId);
  }

  async rescheduleBooking(
    party: CancellationParty,
    userId: string,
    bookingId: string,
    newTimestamp: string,
    reason: string | null
  ): Promise<BookingResponse | null> {
    if (party === 'client') await this.assertClientNotBlocked(userId);
    const timestamp = parseStartTime(newTimestamp);
    const byClient = party === 'client';

    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, party, userId);
      if (!visit) return false;
      const { row, now } = visit;
      if (!this.activeForCancelOrReschedule(now.status)) {
        throw new Error('INVALID_STATE');
      }
      const { barberId } = row;
      // The time the client has now: the agreed one while a request waits.
      const agreed = now.heldTimestamp ?? now.timestamp;

      // A client moves a booking once, and not close to its start: the barber
      // has planned the day around it.
      const movedBefore = row.clientRescheduleCount ?? 0;
      if (byClient) {
        if (movedBefore >= CLIENT_RESCHEDULE_LIMIT) {
          throw new BookingError('RESCHEDULE_LIMIT');
        }
        const hoursLeft = (new Date(agreed).getTime() - Date.now()) / 3_600_000;
        if (hoursLeft < CLIENT_RESCHEDULE_CUTOFF_HOURS) {
          throw new BookingError('RESCHEDULE_TOO_LATE');
        }
      }

      const lockRef = this.firestore
        .collection(COLLECTIONS.BOOKING_LOCKS)
        .doc(barberId);
      await tx.get(lockRef);

      const barber = await tx.get(
        this.firestore.collection(COLLECTIONS.BARBERS).doc(barberId)
      );
      if (!barber.exists || !isPublicBarber(barber.data() ?? {})) {
        throw new BookingError('BARBER_NOT_AVAILABLE');
      }
      const duration = bookingDurationMinutes(
        await this.serviceRowsOfBooking(tx, bookingId)
      );
      // The barber may move a visit onto their own day off; a client may not.
      if (byClient && isDayOff(timestamp, barber.data()?.daysOff)) {
        throw new BookingError('DAY_OFF');
      }
      // The barber may fit in their own walk-ins outside the posted hours.
      if (
        kindOf(row) !== 'walk_in' &&
        !fitsWorkingHours(timestamp, duration, barber.data()?.workingHours)
      ) {
        throw new BookingError('OUTSIDE_WORKING_HOURS');
      }
      await this.assertSlotFree(tx, barberId, timestamp, duration, bookingId);

      let patch: Partial<Booking>;
      if (!byClient) {
        // The barber moving a visit is final.
        patch = {
          status: 'rescheduled',
          previousTimestamp: agreed,
          timestamp,
          rescheduleFromStatus: FieldValue.delete() as never,
          rescheduleOpen: FieldValue.delete() as never,
        };
      } else if (now.status === 'pending_confirmation') {
        // Still a request: it simply asks for another time.
        patch = {
          previousTimestamp: agreed,
          timestamp,
          clientRescheduleCount: movedBefore + 1,
        };
      } else {
        // An agreed visit: the new time is a request the barber answers, and
        // the client keeps the old time until then.
        patch = {
          status: 'pending_confirmation',
          previousTimestamp: agreed,
          timestamp,
          rescheduleFromStatus: now.status,
          rescheduleOpen: true,
          clientRescheduleCount: movedBefore + 1,
        };
      }
      tx.update(this.bookingRef(bookingId), {
        ...patch,
        cancellationReason: reason ?? null,
        updatedAt: new Date(),
      });
      tx.set(lockRef, { updatedAt: new Date() });
      return true;
    });
    if (!found) return null;

    await this.settleLifecycleNotifications(
      byClient ? 'booking_reschedule_requested' : 'booking_rescheduled',
      bookingId
    );
    return this.getBookingById(bookingId);
  }

  async markNoShow(
    barberId: string,
    bookingId: string
  ): Promise<BookingResponse | null> {
    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, 'barber', barberId);
      if (!visit) return false;
      const { now } = visit;
      if (!this.isActiveForArrival(now.status)) {
        throw new Error('INVALID_STATE');
      }
      this.assertStarted(now.timestamp);
      tx.update(this.bookingRef(bookingId), {
        status: 'no_show',
        ...this.closeReschedule(now),
        updatedAt: new Date(),
      });
      return true;
    });
    if (!found) return null;

    await this.settleLifecycleNotifications('no_show', bookingId);
    return this.getBookingById(bookingId);
  }

  async recordArrivalResponse(
    party: CancellationParty,
    userId: string,
    bookingId: string,
    response: 'yes' | 'no'
  ): Promise<BookingResponse | null> {
    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, party, userId);
      if (!visit) return false;
      if (!this.isActiveForArrival(visit.now.status)) {
        throw new Error('INVALID_STATE');
      }
      const confirmedAt = new Date().toISOString();
      const patch: Partial<Booking> =
        party === 'client'
          ? {
              clientArrivalResponse: response,
              clientArrivalConfirmedAt: confirmedAt,
            }
          : {
              barberArrivalResponse: response,
              barberArrivalConfirmedAt: confirmedAt,
            };
      tx.update(this.bookingRef(bookingId), {
        ...patch,
        updatedAt: new Date(),
      });
      return true;
    });
    if (!found) return null;

    if (party === 'client' && response === 'no') {
      await this.settleLifecycleNotifications(
        'booking_client_no_show_signal',
        bookingId
      );
    }
    return this.getBookingById(bookingId);
  }

  async completeBooking(
    barberId: string,
    bookingId: string
  ): Promise<BookingResponse | null> {
    const total = await this.computeServiceTotal(bookingId);
    const found = await this.firestore.runTransaction(async tx => {
      const visit = await this.readVisit(tx, bookingId, 'barber', barberId);
      if (!visit) return false;
      const { now } = visit;
      if (!this.isActiveForArrival(now.status)) {
        throw new Error('INVALID_STATE');
      }
      this.assertStarted(now.timestamp);
      tx.update(this.bookingRef(bookingId), {
        status: 'completed',
        completedAt: new Date().toISOString(),
        serviceTotal: total,
        ...this.closeReschedule(now),
        updatedAt: new Date(),
      });
      return true;
    });
    if (!found) return null;

    await this.settleLifecycleNotifications('booking_completed', bookingId);
    return this.getBookingById(bookingId);
  }

  /**
   * Writes down the requests whose time passed without an answer and tells the
   * client. Reading already treats them as over; this is what sends the push.
   * Run on a schedule. Returns how many were closed.
   */
  async closeUnansweredRequests(now: number = Date.now()): Promise<number> {
    const waiting = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('status', '==', 'pending_confirmation')
      .get();

    let closed = 0;
    for (const doc of waiting.docs) {
      const kind = await this.firestore.runTransaction(async tx => {
        const snap = await tx.get(this.bookingRef(doc.id));
        const row = snap.data() as Booking | undefined;
        // Answered or cancelled since the query.
        if (row?.status !== 'pending_confirmation') return null;
        const state = effectiveBooking(row, now);
        if (state.status === 'pending_confirmation') return null;
        const move = state.rescheduleLapsed;
        tx.update(this.bookingRef(doc.id), {
          status: state.status,
          ...(move
            ? this.closeReschedule(state)
            : { cancellationReason: EXPIRED_REASON }),
          updatedAt: new Date(),
        });
        // News a day old is noise: close those quietly.
        const asked = new Date(row.timestamp).getTime();
        if (now - asked > 24 * HOUR_MS) return 'quiet';
        return move ? 'booking_reschedule_expired' : 'booking_expired';
      });
      if (!kind) continue;
      closed += 1;
      if (kind !== 'quiet') {
        await this.settleLifecycleNotifications(kind, doc.id);
      }
    }
    return closed;
  }

  private encodeBookingHistoryCursor(timestamp: string, id: string): string {
    return Buffer.from(`${timestamp}|${id}`, 'utf8').toString('base64url');
  }

  private decodeBookingHistoryCursor(
    cursor: string
  ): { timestamp: string; id: string } | null {
    try {
      const raw = Buffer.from(cursor, 'base64url').toString('utf8');
      const pipe = raw.indexOf('|');
      if (pipe < 0) return null;
      return { timestamp: raw.slice(0, pipe), id: raw.slice(pipe + 1) };
    } catch {
      return null;
    }
  }

  /**
   * Map a `status` query-string value to the set of Firestore status values that
   * should be included.  Returns `undefined` when no filter should be applied.
   */
  private resolveStatusFilter(
    status: string | undefined
  ): BookingStatus[] | undefined {
    if (!status) return undefined;
    switch (status) {
      case 'upcoming':
        return ['pending_confirmation', 'confirmed', 'rescheduled'];
      case 'past':
        return ['completed', 'cancelled', 'declined', 'no_show'];
      default:
        // Treat any other value as a direct single-status filter if it is a valid status
        if (
          status === 'pending_confirmation' ||
          status === 'confirmed' ||
          status === 'declined' ||
          status === 'cancelled' ||
          status === 'rescheduled' ||
          status === 'completed' ||
          status === 'no_show'
        ) {
          return [status];
        }
        return undefined;
    }
  }

  private async hasReview(bookingId: string): Promise<boolean> {
    const found = await this.firestore
      .collection(COLLECTIONS.REVIEWS)
      .where('bookingId', '==', bookingId)
      .limit(1)
      .get();
    return !found.empty;
  }

  /** Paginated booking contracts for the authenticated client (all barbers, newest first). */
  async listBookingHistoryForClient(
    clientId: string,
    limit: number,
    cursor?: string,
    status?: string
  ): Promise<{ items: BookingContract[]; next_cursor: string | null }> {
    // Over-fetch when a status filter is active so in-memory filtering still yields a
    // full page (avoids needing a composite Firestore index on clientId+status+timestamp).
    const fetchLimit = status ? limit * 4 : limit;

    // Query type after orderBy/startAfter chaining is awkward to name in admin SDK typings.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Firestore Query chain
    let q: any = this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('clientId', '==', clientId)
      .orderBy('timestamp', 'desc')
      .limit(fetchLimit + 1);

    if (cursor) {
      const dec = this.decodeBookingHistoryCursor(cursor);
      if (dec) {
        const pivot = await this.firestore
          .collection(COLLECTIONS.BOOKINGS)
          .doc(dec.id)
          .get();
        if (pivot.exists) {
          q = q.startAfter(pivot);
        }
      }
    }

    const snapshot = await q.get();
    const statusFilter = this.resolveStatusFilter(status);

    // Pre-filter on raw document status before the expensive per-booking enrichment,
    // so getBookingById is only called for docs that will actually appear in the page.
    const scanned = snapshot.docs.slice(0, fetchLimit);
    const candidateDocs = statusFilter
      ? scanned.filter((d: QueryDocumentSnapshot) => {
          const row = d.data() as Booking;
          return statusFilter.includes(effectiveBooking(row).status);
        })
      : scanned;

    const hasMore = candidateDocs.length > limit;
    const docs = candidateDocs.slice(0, limit);

    const items: BookingContract[] = [];
    for (const d of docs) {
      const row = await this.getBookingById(d.id);
      if (!row) continue;
      const item = bookingResponseToContract(row);
      if (item.status === 'completed') {
        item.reviewed = await this.hasReview(item.id);
      }
      items.push(item);
    }

    // Rows left unread also mean more, even when the filter left a short page.
    let next_cursor: string | null = null;
    const last = hasMore
      ? docs[docs.length - 1]
      : snapshot.docs.length > fetchLimit
        ? scanned[scanned.length - 1]
        : undefined;
    if (last) {
      const data = last.data() as Booking;
      next_cursor = this.encodeBookingHistoryCursor(data.timestamp, last.id);
    }

    return { items, next_cursor };
  }

  /**
   * The arrival check-in window is entirely client-driven (no server cron):
   * the mobile app decides when to show the prompt using its own clock, and
   * this method is just the foreground-poll backstop for "is anything
   * currently due for *me*". A booking is "due" from a few minutes before
   * its start until a while after, so a user who was away around the exact
   * moment still gets asked when they come back to the app.
   */
  private isWithinArrivalWindow(timestampIso: string): boolean {
    const startsAt = new Date(timestampIso).getTime();
    const now = Date.now();
    const beforeMs = 10 * 60_000;
    const afterMs = 20 * 60_000;
    return startsAt - now <= beforeMs && now - startsAt <= afterMs;
  }

  /** The earliest and latest start times the check-in window can hold. */
  private arrivalFrom(): string {
    return new Date(Date.now() - 20 * 60_000).toISOString();
  }

  private arrivalTo(): string {
    return new Date(Date.now() + 10 * 60_000).toISOString();
  }

  /** Bookings for this client that are due for an arrival check-in and unanswered. */
  async listArrivalPendingForClient(
    clientId: string
  ): Promise<BookingContract[]> {
    const snapshot = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('clientId', '==', clientId)
      // Only visits near now: polled every few seconds, so never the history.
      .where('timestamp', '>=', this.arrivalFrom())
      .where('timestamp', '<=', this.arrivalTo())
      .orderBy('timestamp', 'desc')
      .get();

    const pendingDocs = snapshot.docs.filter(d => {
      const b = d.data() as Booking;
      const st = normalizeBookingStatus(b.status);
      return (
        this.isActiveForArrival(st) &&
        !b.clientArrivalResponse &&
        this.isWithinArrivalWindow(b.timestamp)
      );
    });

    const items: BookingContract[] = [];
    for (const d of pendingDocs) {
      const row = await this.getBookingById(d.id);
      if (row) items.push(bookingResponseToContract(row));
    }
    return items;
  }

  /** Bookings for this barber that are due for an arrival check-in and unanswered. */
  async listArrivalPendingForBarber(
    barberId: string
  ): Promise<BookingContract[]> {
    const snapshot = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', barberId)
      // Only visits near now: polled every few seconds, so never the history.
      .where('timestamp', '>=', this.arrivalFrom())
      .where('timestamp', '<=', this.arrivalTo())
      .orderBy('timestamp', 'asc')
      .get();

    const pendingDocs = snapshot.docs.filter(d => {
      const b = d.data() as Booking;
      const st = normalizeBookingStatus(b.status);
      return (
        kindOf(b) === 'booking' &&
        this.isActiveForArrival(st) &&
        !b.barberArrivalResponse &&
        this.isWithinArrivalWindow(b.timestamp)
      );
    });

    const items: BookingContract[] = [];
    for (const d of pendingDocs) {
      const row = await this.getBookingById(d.id);
      if (row) items.push(bookingResponseToContract(row));
    }
    return items;
  }
}

export const bookingService = new BookingServiceClass();
