import { Booking, BookingKind, BookingStatus } from '../models/booking';
import { normalizeBookingStatus } from './bookingContract';
import { tashkentMinutesOfDay, tashkentWeekday } from './tashkentTime';

/**
 * Duration math mirrors `calculateTotalDuration` in `@my-barber/types`, which
 * the mobile slot grid uses, so the server and the app agree on overlaps.
 */
const BUFFER_MINUTES = 5;
const GRANULARITY_MINUTES = 30;
const DEFAULT_SERVICE_MINUTES = 30;

export const EXPIRED_REASON = 'expired';

export const BLOCK_STEP_MINUTES = GRANULARITY_MINUTES;
export const BLOCK_MAX_MINUTES = 12 * 60;

export function kindOf(booking: Pick<Booking, 'kind'>): BookingKind {
  return booking.kind ?? 'booking';
}

/** A time block is the barber's own time: it has no client, services or outcome. */
export function isTimeBlock(booking: Pick<Booking, 'kind'>): boolean {
  return kindOf(booking) === 'time_block';
}

/** Whole steps only, so a block lines up with the slot grid clients see. */
export function isValidBlockLength(minutes: unknown): minutes is number {
  return (
    typeof minutes === 'number' &&
    Number.isInteger(minutes) &&
    minutes >= BLOCK_STEP_MINUTES &&
    minutes <= BLOCK_MAX_MINUTES &&
    minutes % BLOCK_STEP_MINUTES === 0
  );
}

export function bookingDurationMinutes(
  services: ReadonlyArray<{ durationMinutes?: number | null }>
): number {
  const sum = services.reduce((acc, s) => {
    const d = s.durationMinutes;
    return acc + (typeof d === 'number' && d > 0 ? d : DEFAULT_SERVICE_MINUTES);
  }, 0);
  const raw = sum + BUFFER_MINUTES * Math.max(0, services.length - 1);
  return Math.max(
    GRANULARITY_MINUTES,
    Math.ceil(raw / GRANULARITY_MINUTES) * GRANULARITY_MINUTES
  );
}

/**
 * A request the barber never answered is void once its start time has passed.
 * Derived on read, so no scheduled job is needed.
 */
export function isExpiredRequest(
  status: string | undefined,
  timestamp: string,
  now: number = Date.now()
): boolean {
  return (
    normalizeBookingStatus(status) === 'pending_confirmation' &&
    new Date(timestamp).getTime() < now
  );
}

export function effectiveBookingStatus(
  status: string | undefined,
  timestamp: string,
  now: number = Date.now()
): BookingStatus {
  return isExpiredRequest(status, timestamp, now)
    ? 'cancelled'
    : normalizeBookingStatus(status);
}

type StoredVisit = Pick<
  Booking,
  'status' | 'timestamp' | 'previousTimestamp' | 'rescheduleFromStatus'
>;

export interface EffectiveBooking {
  status: BookingStatus;
  /** When the visit is now: the new time while a move request waits, else the agreed one. */
  timestamp: string;
  /** The agreed time a waiting move request still holds for the client, else null. */
  heldTimestamp: string | null;
  /** The barber did not answer a move request in time: the old time stands. */
  rescheduleLapsed: boolean;
}

/**
 * What a stored booking means right now. A client's new time is only a
 * request: the old time stays the client's until the barber answers, and the
 * booking falls back to it when the barber does not answer before either
 * time comes.
 */
export function effectiveBooking(
  b: StoredVisit,
  now: number = Date.now()
): EffectiveBooking {
  const from = b.rescheduleFromStatus
    ? normalizeBookingStatus(b.rescheduleFromStatus)
    : null;
  if (
    from &&
    b.previousTimestamp &&
    normalizeBookingStatus(b.status) === 'pending_confirmation'
  ) {
    const firstStart = Math.min(
      new Date(b.timestamp).getTime(),
      new Date(b.previousTimestamp).getTime()
    );
    if (now < firstStart) {
      return {
        status: 'pending_confirmation',
        timestamp: b.timestamp,
        heldTimestamp: b.previousTimestamp,
        rescheduleLapsed: false,
      };
    }
    return {
      status: from,
      timestamp: b.previousTimestamp,
      heldTimestamp: null,
      rescheduleLapsed: true,
    };
  }
  return {
    status: effectiveBookingStatus(b.status, b.timestamp, now),
    timestamp: b.timestamp,
    heldTimestamp: null,
    rescheduleLapsed: false,
  };
}

/** Whether a booking in this status occupies the barber's time. */
export function occupiesSlot(status: BookingStatus): boolean {
  return status !== 'cancelled' && status !== 'declined';
}

const TIME = String.raw`(\d{1,2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?`;
const RANGE = new RegExp(`${TIME}\\s*[-–—]\\s*${TIME}`, 'gi');
const DAY_MINUTES = 24 * 60;

function minutesOf(
  hour: string,
  minute?: string,
  half?: string
): number | null {
  // A bare number ("9-5") is too ambiguous to be a time.
  if (minute === undefined && !half) return null;
  const h = Number(hour);
  const m = Number(minute ?? 0);
  if (m > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    return ((h % 12) + (half.toLowerCase() === 'p' ? 12 : 0)) * 60 + m;
  }
  const total = h * 60 + m;
  return total <= DAY_MINUTES ? total : null;
}

/**
 * `workingHours` is free text. Return a window only when it holds exactly one
 * readable range, in 24-hour or AM/PM form; anything else must never block a
 * booking. Mirrors `parseWorkingWindow` in `@my-barber/types`.
 */
export function parseWorkingWindow(
  text: unknown
): { open: number; close: number } | null {
  if (typeof text !== 'string') return null;
  const windows: { open: number; close: number }[] = [];
  for (const [, oh, om, oHalf, ch, cm, cHalf] of text.matchAll(RANGE)) {
    const open = minutesOf(oh, om, oHalf);
    let close = minutesOf(ch, cm, cHalf);
    // "12:00 AM" as a closing time is the end of the day.
    if (close === 0 && cHalf) close = DAY_MINUTES;
    if (open === null || close === null) continue;
    if (close > open) windows.push({ open, close });
  }
  return windows.length === 1 ? windows[0] : null;
}

export function fitsWorkingHours(
  timestamp: string,
  durationMinutes: number,
  workingHours: unknown
): boolean {
  const window = parseWorkingWindow(workingHours);
  if (!window) return true;
  const start = tashkentMinutesOfDay(timestamp);
  return start >= window.open && start + durationMinutes <= window.close;
}

/** Whether the barber does not work on the weekday this instant falls on. */
export function isDayOff(timestamp: string, daysOff: unknown): boolean {
  if (!Array.isArray(daysOff)) return false;
  return daysOff.includes(tashkentWeekday(timestamp));
}

/** The weekdays the API accepts as days off: whole numbers 0-6, none twice, not all seven. */
export function isValidDaysOff(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= 6 &&
    value.every(d => Number.isInteger(d) && d >= 0 && d <= 6) &&
    new Set(value).size === value.length
  );
}
