import { snapshotOf } from '../utils/bookedService';
import { v4 as uuidv4 } from 'uuid';
import { Transaction } from 'firebase-admin/firestore';
import { db, COLLECTIONS } from '../config/database';
import { Booking, BlockRepeat } from '../models/booking';
import { BookingError } from '../utils/bookingErrors';
import {
  bookingDurationMinutes,
  effectiveBooking,
  isTimeBlock,
  occupiesSlot,
} from '../utils/bookingRules';
import { logger } from '../utils/logger';
import {
  TASHKENT_OFFSET_MINUTES,
  tashkentWeekday,
} from '../utils/tashkentTime';
import { bookingService, parseStartTime } from './bookingService';

const DAY_MS = 24 * 60 * 60_000;
const OFFSET_MS = TASHKENT_OFFSET_MINUTES * 60_000;
/** How far ahead a repeating block is written. */
const SERIES_HORIZON_DAYS = 90;
/** A series is topped up once fewer days than this remain. */
const SERIES_REFILL_DAYS = 60;

export interface WalkInInput {
  timestamp: string;
  serviceIds: string[];
  guestName: string;
  guestPhone?: string;
  note?: string;
}

export interface TimeBlockInput {
  timestamp: string;
  durationMinutes: number;
  note?: string;
  repeat: BlockRepeat;
}

export interface SkippedBlock {
  timestamp: string;
  /** The booking or block that is already there. */
  bookingId: string;
}

export interface TimeBlockResult {
  bookingId: string | null;
  seriesId: string | null;
  created: number;
  skipped: SkippedBlock[];
}

/** Whether the Tashkent calendar day of this instant is a Saturday or Sunday. */
function isWeekend(ms: number): boolean {
  const day = new Date(ms + OFFSET_MS).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Start times of a repeating block after `firstMs`, up to `untilMs`. Tashkent
 * has no daylight saving, so adding whole days keeps the wall-clock time.
 */
export function occurrenceStarts(
  firstMs: number,
  repeat: BlockRepeat,
  untilMs: number,
  includeFirst: boolean
): number[] {
  const starts: number[] = includeFirst ? [firstMs] : [];
  if (repeat === 'none') return starts;
  const stepDays = repeat === 'weekly' ? 7 : 1;
  for (
    let ms = firstMs + stepDays * DAY_MS;
    ms <= untilMs;
    ms += stepDays * DAY_MS
  ) {
    if (repeat === 'weekdays' && isWeekend(ms)) continue;
    starts.push(ms);
  }
  return starts;
}

export class CalendarService {
  private firestore = db.getFirestore();

  /** A client the barber wrote down by hand: confirmed straight away. */
  async createWalkIn(barberId: string, input: WalkInInput): Promise<string> {
    // The barber may record a visit that already happened.
    const timestamp = parseStartTime(input.timestamp, true);
    const bookingId = uuidv4();

    await this.firestore.runTransaction(async tx => {
      const lockRef = this.firestore
        .collection(COLLECTIONS.BOOKING_LOCKS)
        .doc(barberId);
      await tx.get(lockRef);

      const barber = await tx.get(
        this.firestore.collection(COLLECTIONS.BARBERS).doc(barberId)
      );
      if (!barber.exists) throw new BookingError('BARBER_NOT_AVAILABLE');

      const services: Array<{ durationMinutes?: number }> = [];
      for (const serviceId of input.serviceIds) {
        const service = await tx.get(
          this.firestore.collection(COLLECTIONS.BARBER_SERVICES).doc(serviceId)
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

      await bookingService.assertSlotFree(
        tx,
        barberId,
        timestamp,
        bookingDurationMinutes(services)
      );

      const booking: Booking = {
        id: bookingId,
        barberId,
        clientId: '',
        kind: 'walk_in',
        guestName: input.guestName,
        ...(input.guestPhone ? { guestPhone: input.guestPhone } : {}),
        ...(input.note ? { note: input.note } : {}),
        timestamp,
        status: 'confirmed',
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
      for (const [index, serviceId] of input.serviceIds.entries()) {
        const joinId = uuidv4();
        tx.set(
          this.firestore.collection(COLLECTIONS.BOOKING_SERVICES).doc(joinId),
          { id: joinId, bookingId, serviceId, ...snapshotOf(services[index]) }
        );
      }
      tx.set(lockRef, { updatedAt: new Date() });
    });

    logger.info('Walk-in created', { bookingId, barberId });
    return bookingId;
  }

  /**
   * Writes one block per start time that is free. Starts that run into a
   * booking or another block are returned instead of written.
   */
  private async placeBlocks(
    tx: Transaction,
    barberId: string,
    starts: number[],
    template: {
      durationMinutes: number;
      note?: string;
      repeat: BlockRepeat;
      seriesId: string | null;
    }
  ): Promise<{ ids: string[]; skipped: SkippedBlock[] }> {
    const ids: string[] = [];
    const skipped: SkippedBlock[] = [];
    if (starts.length === 0) return { ids, skipped };

    const lengthMs = template.durationMinutes * 60_000;
    const busy = await bookingService.loadBusyIntervals(
      tx,
      barberId,
      starts[0],
      starts[starts.length - 1] + lengthMs
    );

    for (const start of starts) {
      const clash = busy.find(b => b.start < start + lengthMs && b.end > start);
      if (clash) {
        skipped.push({
          timestamp: new Date(start).toISOString(),
          bookingId: clash.id,
        });
        continue;
      }
      const id = uuidv4();
      const block: Booking = {
        id,
        barberId,
        clientId: '',
        kind: 'time_block',
        durationMinutes: template.durationMinutes,
        ...(template.note ? { note: template.note } : {}),
        repeat: template.repeat,
        ...(template.seriesId ? { seriesId: template.seriesId } : {}),
        timestamp: new Date(start).toISOString(),
        status: 'confirmed',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      tx.set(this.firestore.collection(COLLECTIONS.BOOKINGS).doc(id), block);
      ids.push(id);
    }
    return { ids, skipped };
  }

  async createTimeBlocks(
    barberId: string,
    input: TimeBlockInput
  ): Promise<TimeBlockResult> {
    const first = new Date(parseStartTime(input.timestamp)).getTime();
    const starts = occurrenceStarts(
      first,
      input.repeat,
      first + SERIES_HORIZON_DAYS * DAY_MS,
      true
    );
    const seriesId = input.repeat === 'none' ? null : uuidv4();

    const placed = await this.firestore.runTransaction(async tx => {
      const lockRef = this.firestore
        .collection(COLLECTIONS.BOOKING_LOCKS)
        .doc(barberId);
      await tx.get(lockRef);
      const result = await this.placeBlocks(tx, barberId, starts, {
        durationMinutes: input.durationMinutes,
        note: input.note,
        repeat: input.repeat,
        seriesId,
      });
      if (result.ids.length > 0) tx.set(lockRef, { updatedAt: new Date() });
      return result;
    });

    logger.info('Time blocks created', {
      barberId,
      created: placed.ids.length,
      skipped: placed.skipped.length,
    });
    return {
      bookingId: placed.ids[0] ?? null,
      seriesId,
      created: placed.ids.length,
      skipped: placed.skipped,
    };
  }

  /**
   * Frees a block. `one` frees this occurrence; `future` also ends the series
   * so it is not written again. Freed blocks stay as cancelled rows: that is
   * what keeps a series from refilling the day the barber just cleared.
   */
  async deleteTimeBlock(
    barberId: string,
    blockId: string,
    scope: 'one' | 'future'
  ): Promise<boolean> {
    const ref = this.firestore.collection(COLLECTIONS.BOOKINGS).doc(blockId);
    const doc = await ref.get();
    const block = doc.data() as Booking | undefined;
    if (!doc.exists || !block || block.barberId !== barberId) return false;
    if (!isTimeBlock(block)) return false;

    const patch = {
      status: 'cancelled' as const,
      cancelledBy: 'barber' as const,
      updatedAt: new Date(),
    };

    if (scope === 'future' && block.seriesId) {
      const later = await this.firestore
        .collection(COLLECTIONS.BOOKINGS)
        .where('barberId', '==', barberId)
        .where('timestamp', '>=', block.timestamp)
        .get();
      const batch = this.firestore.batch();
      for (const row of later.docs) {
        const data = row.data() as Booking;
        if (data.seriesId !== block.seriesId) continue;
        batch.update(row.ref, { ...patch, repeat: 'none' });
      }
      await batch.commit();
      return true;
    }

    await ref.update(patch);
    return true;
  }

  /**
   * Upcoming visits that fall on these weekdays: what stands in the way of
   * making them days off. Requests still waiting for an answer count.
   */
  async findDayOffConflicts(
    barberId: string,
    weekdays: number[],
    now: number = Date.now()
  ): Promise<SkippedBlock[]> {
    if (weekdays.length === 0) return [];
    const upcoming = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', barberId)
      .where('timestamp', '>=', new Date(now).toISOString())
      .get();

    const conflicts: SkippedBlock[] = [];
    for (const doc of upcoming.docs) {
      const row = doc.data() as Booking;
      if (isTimeBlock(row)) continue;
      if (!occupiesSlot(effectiveBooking(row).status)) {
        continue;
      }
      if (weekdays.includes(tashkentWeekday(row.timestamp))) {
        conflicts.push({ timestamp: row.timestamp, bookingId: doc.id });
      }
    }
    return conflicts.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  /**
   * Repeating blocks are written ahead of time. Called when the calendar opens,
   * this writes more of any series that is running short.
   */
  async extendSeries(
    barberId: string,
    now: number = Date.now()
  ): Promise<void> {
    const upcoming = await this.firestore
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', barberId)
      .where('timestamp', '>=', new Date(now - DAY_MS).toISOString())
      .get();

    const latest = new Map<string, Booking>();
    for (const doc of upcoming.docs) {
      const row = doc.data() as Booking;
      if (!isTimeBlock(row) || !row.seriesId) continue;
      const best = latest.get(row.seriesId);
      if (!best || row.timestamp > best.timestamp)
        latest.set(row.seriesId, row);
    }

    const refillBefore = now + SERIES_REFILL_DAYS * DAY_MS;
    const horizon = now + SERIES_HORIZON_DAYS * DAY_MS;

    for (const last of latest.values()) {
      const repeat = last.repeat ?? 'none';
      const lastMs = new Date(last.timestamp).getTime();
      if (repeat === 'none' || lastMs >= refillBefore) continue;

      const starts = occurrenceStarts(lastMs, repeat, horizon, false);
      try {
        await this.firestore.runTransaction(async tx => {
          const lockRef = this.firestore
            .collection(COLLECTIONS.BOOKING_LOCKS)
            .doc(barberId);
          await tx.get(lockRef);
          const result = await this.placeBlocks(tx, barberId, starts, {
            durationMinutes: last.durationMinutes ?? 30,
            note: last.note,
            repeat,
            seriesId: last.seriesId ?? null,
          });
          if (result.ids.length > 0) tx.set(lockRef, { updatedAt: new Date() });
        });
      } catch (error) {
        logger.warn('Could not extend a repeating block', {
          barberId,
          seriesId: last.seriesId,
          error,
        });
      }
    }
  }
}

export const calendarService = new CalendarService();
