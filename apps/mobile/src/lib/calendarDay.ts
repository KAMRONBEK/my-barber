// What the barber's calendar shows for a day: visits, own blocked time and the
// free windows between them. Pure functions, so every view (list, grid, week
// strip) reads the same day the same way.

import { calculateTotalDuration, parseWorkingWindow } from '@my-barber/types';
import { occupiesTime } from './bookingActions';
import { DEFAULT_SERVICE_MINUTES, serviceMinutes } from './duration';
import { tz, tzDate } from './tashkent';

export const STEP_MINUTES = 30;
const MIN = 60_000;
const DAY_MINUTES = 24 * 60;
const DEFAULT_OPEN = 9 * 60;
const DEFAULT_CLOSE = 20 * 60;

export type CalendarKind = 'booking' | 'walk_in' | 'time_block';

export interface CalendarBooking {
  bookingId: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone?: string;
  timestamp: string;
  status?: string;
  services: { name: string; price: number; durationMinutes?: number }[];
  kind?: Exclude<CalendarKind, 'booking'>;
  note?: string;
  durationMinutes?: number;
  seriesId?: string;
  repeat?: 'none' | 'daily' | 'weekdays' | 'weekly';
  /** A client asked to move an agreed visit: declining keeps them at this time. */
  agreedTimestamp?: string;
  /** The client's account, for a client's own booking. */
  clientId?: string;
}

export const kindOf = (b: Pick<CalendarBooking, 'kind'>): CalendarKind => b.kind ?? 'booking';
export const isBlock = (b: Pick<CalendarBooking, 'kind'>) => b.kind === 'time_block';

const startOf = (b: Pick<CalendarBooking, 'timestamp'>) => new Date(b.timestamp).getTime();

/** How long the visit is shown to run (the sum of its services). */
export function shownMinutes(b: CalendarBooking): number {
  return isBlock(b) ? (b.durationMinutes ?? STEP_MINUTES) : serviceMinutes(b.services);
}

/**
 * How long it holds the barber's time. The same rounding the API and the
 * clients' slot grid use, so a free window here is bookable there.
 */
export function occupiedMinutes(b: CalendarBooking): number {
  if (isBlock(b)) return b.durationMinutes ?? STEP_MINUTES;
  return calculateTotalDuration(b.services) || DEFAULT_SERVICE_MINUTES;
}

export function localDayStart(d: Date): Date {
  return tzDate(tz.year(d), tz.month(d), tz.date(d));
}

export const isSameLocalDay = (a: Date, b: Date) =>
  tz.year(a) === tz.year(b) && tz.month(a) === tz.month(b) && tz.date(a) === tz.date(b);

/** Local `YYYY-MM-DD`. Not `toISOString`: that goes through UTC and shifts the day. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${tz.year(d)}-${p(tz.month(d) + 1)}-${p(tz.date(d))}`;
}

export function addLocalDays(d: Date, days: number): Date {
  return tzDate(tz.year(d), tz.month(d), tz.date(d) + days);
}

/** A month ahead or back that stays inside the target month (Jan 31 + 1 → Feb 28). */
export function addMonthsClamped(d: Date, months: number): Date {
  const target = tzDate(tz.year(d), tz.month(d) + months, 1);
  const last = tz.date(tzDate(tz.year(target), tz.month(target) + 1, 0));
  return tzDate(tz.year(target), tz.month(target), Math.min(tz.date(d), last));
}

/** Monday of the week the date falls in. */
export function weekStart(d: Date): Date {
  const day = tz.day(d);
  return addLocalDays(localDayStart(d), day === 0 ? -6 : 1 - day);
}

export interface MonthWindow {
  /** Part of the query key: the calendar month the selected day is in. */
  key: string;
  from: string;
  /** Exclusive. */
  to: string;
}

/**
 * The days one request covers around a month: the weeks that touch it plus a
 * week either side, so swiping the week strip across a month edge stays filled
 * while the next window loads. At most 62 days, the API's limit.
 */
export function monthWindow(d: Date): MonthWindow {
  const first = tzDate(tz.year(d), tz.month(d), 1);
  const next = tzDate(tz.year(d), tz.month(d) + 1, 1);
  return {
    key: `${tz.year(first)}-${String(tz.month(first) + 1).padStart(2, '0')}`,
    from: dayKey(addLocalDays(weekStart(first), -7)),
    to: dayKey(addLocalDays(weekStart(addLocalDays(next, -1)), 14)),
  };
}

export interface DayCounts {
  visits: number;
  pending: number;
  blocks: number;
}

/** What each day holds, for the dots in the week strip and the month sheet. */
export function countsByDay(bookings: ReadonlyArray<CalendarBooking>): Map<string, DayCounts> {
  const map = new Map<string, DayCounts>();
  for (const b of bookings) {
    if (!occupiesTime(b.status)) continue;
    const key = dayKey(new Date(b.timestamp));
    const counts = map.get(key) ?? { visits: 0, pending: 0, blocks: 0 };
    if (isBlock(b)) counts.blocks += 1;
    else {
      counts.visits += 1;
      if (b.status === 'pending_confirmation') counts.pending += 1;
    }
    map.set(key, counts);
  }
  return map;
}

/** 0–3 dots for how busy a day is. */
export function dotsFor(counts: DayCounts | undefined): number {
  const n = counts?.visits ?? 0;
  if (n === 0) return 0;
  return n <= 2 ? 1 : n <= 4 ? 2 : 3;
}

export interface DayWindow {
  open: number;
  close: number;
}

/** Opening hours in minutes; 09:00–20:00 when the text cannot be read. */
export function openingWindow(workingHours: unknown): DayWindow {
  const w = parseWorkingWindow(workingHours);
  return w
    ? { open: w.openMinutes, close: Math.min(w.closeMinutes, DAY_MINUTES) }
    : { open: DEFAULT_OPEN, close: DEFAULT_CLOSE };
}

export type AgendaItem =
  | { type: 'visit'; key: string; booking: CalendarBooking; start: number; end: number; nowAt?: number }
  | { type: 'block'; key: string; booking: CalendarBooking; start: number; end: number; nowAt?: number }
  | { type: 'free'; key: string; start: number; end: number; minutes: number }
  | { type: 'now'; key: string; start: number };

const floorStep = (m: number) => Math.floor(m / STEP_MINUTES) * STEP_MINUTES;
const ceilStep = (m: number) => Math.ceil(m / STEP_MINUTES) * STEP_MINUTES;

/** The bookings and blocks of one local day that take up time, earliest first. */
export function dayBookings(
  bookings: ReadonlyArray<CalendarBooking>,
  day: Date,
): CalendarBooking[] {
  return bookings
    .filter((b) => occupiesTime(b.status) && isSameLocalDay(new Date(b.timestamp), day))
    .sort((a, b) => startOf(a) - startOf(b));
}

/** The hours the day view covers: the opening hours, stretched to hold every booking. */
export function viewWindow(
  window: DayWindow,
  items: ReadonlyArray<CalendarBooking>,
  day: Date,
): DayWindow {
  const dayStart = localDayStart(day).getTime();
  let { open, close } = window;
  for (const b of items) {
    const s = (startOf(b) - dayStart) / MIN;
    const e = s + occupiedMinutes(b);
    open = Math.min(open, floorStep(s));
    close = Math.max(close, ceilStep(e));
  }
  return { open: Math.max(0, open), close: Math.min(DAY_MINUTES, close) };
}

/**
 * Visits, blocks and the free windows between them for one day, in time order.
 * On today, the past is not offered as free time and a "now" marker is placed.
 */
export function buildAgenda(input: {
  bookings: ReadonlyArray<CalendarBooking>;
  day: Date;
  window: DayWindow;
  now?: number;
  /** A day the barber does not work: no free time is offered. */
  dayOff?: boolean;
}): AgendaItem[] {
  const { day } = input;
  const now = input.now ?? Date.now();
  const mine = dayBookings(input.bookings, day);
  const dayStart = localDayStart(day).getTime();
  const view = viewWindow(input.window, mine, day);
  const isToday = isSameLocalDay(new Date(now), day);

  const items: AgendaItem[] = mine.map((b) => {
    const start = startOf(b);
    return {
      type: isBlock(b) ? 'block' : 'visit',
      key: b.bookingId,
      booking: b,
      start,
      end: start + shownMinutes(b) * MIN,
    } as AgendaItem;
  });

  let cursor = dayStart + view.open * MIN;
  if (isToday) cursor = Math.max(cursor, dayStart + ceilStep((now - dayStart) / MIN) * MIN);
  const limit = dayStart + view.close * MIN;

  const free = (from: number, to: number) => {
    if (!input.dayOff && to - from >= STEP_MINUTES * MIN) {
      items.push({
        type: 'free',
        key: `free-${from}`,
        start: from,
        end: to,
        minutes: Math.round((to - from) / MIN),
      });
    }
  };

  for (const b of mine) {
    const start = startOf(b);
    free(cursor, Math.min(start, limit));
    cursor = Math.max(cursor, start + occupiedMinutes(b) * MIN);
  }
  free(cursor, limit);

  if (isToday && now >= dayStart + view.open * MIN && now < limit) {
    // While a visit is going on, "now" is inside it, not after it.
    const during = items.find(
      (i): i is Extract<AgendaItem, { type: 'visit' | 'block' }> =>
        (i.type === 'visit' || i.type === 'block') && now > i.start && now < i.end,
    );
    if (during) during.nowAt = now;
    else items.push({ type: 'now', key: 'now', start: now });
  }

  const rank = { now: 0, free: 1, visit: 2, block: 2 } as const;
  return items.sort((a, b) => a.start - b.start || rank[a.type] - rank[b.type]);
}

export interface DaySummary {
  visits: number;
  pending: number;
  freeMinutes: number;
  /** Money counts once a visit is marked done. */
  income: number;
}

export function summarize(agenda: ReadonlyArray<AgendaItem>): DaySummary {
  const out: DaySummary = { visits: 0, pending: 0, freeMinutes: 0, income: 0 };
  for (const item of agenda) {
    if (item.type === 'free') out.freeMinutes += item.minutes;
    if (item.type !== 'visit') continue;
    out.visits += 1;
    if (item.booking.status === 'pending_confirmation') out.pending += 1;
    if (item.booking.status === 'completed') {
      out.income += item.booking.services.reduce((sum, s) => sum + (s.price ?? 0), 0);
    }
  }
  return out;
}

/** Whether `minutes` starting at `startMs` fits without touching anything else. */
export function isFree(
  bookings: ReadonlyArray<CalendarBooking>,
  startMs: number,
  minutes: number,
  ignoreId?: string,
): boolean {
  const endMs = startMs + minutes * MIN;
  return !bookings.some((b) => {
    if (b.bookingId === ignoreId || !occupiesTime(b.status)) return false;
    const s = startOf(b);
    return s < endMs && s + occupiedMinutes(b) * MIN > startMs;
  });
}

/** Start times a day offers, every half hour. */
export function stepTimes(fromMinutes: number, toMinutes: number): number[] {
  const out: number[] = [];
  for (let m = ceilStep(fromMinutes); m < toMinutes; m += STEP_MINUTES) out.push(m);
  return out;
}

/** The instant of `minutes` after Tashkent midnight of `day`. */
export function atMinutes(day: Date, minutes: number): Date {
  return new Date(localDayStart(day).getTime() + minutes * MIN);
}

/** The next free half hour from now on today, otherwise the day's opening time. */
export function suggestedStart(day: Date, window: DayWindow, now: number = Date.now()): Date {
  if (isSameLocalDay(new Date(now), day)) {
    const nowMinutes = (now - localDayStart(day).getTime()) / MIN;
    return atMinutes(day, Math.max(window.open, ceilStep(nowMinutes)));
  }
  return atMinutes(day, window.open);
}

export type DayPeriod = 'morning' | 'day' | 'evening';

/** Morning until noon, day until five, then evening. */
export function periodOf(minutesOfDay: number): DayPeriod {
  if (minutesOfDay < 12 * 60) return 'morning';
  return minutesOfDay < 17 * 60 ? 'day' : 'evening';
}

/**
 * The half-hour starts a free window offers: every step on the clock grid where
 * a half hour still fits before the window ends.
 */
export function freeSlotStarts(window: { start: number; end: number }, day: Date): number[] {
  const dayStart = localDayStart(day).getTime();
  const startMin = Math.ceil((window.start - dayStart) / MIN / STEP_MINUTES) * STEP_MINUTES;
  const endMin = Math.floor((window.end - dayStart) / MIN);
  const out: number[] = [];
  for (let m = startMin; m + STEP_MINUTES <= endMin; m += STEP_MINUTES) out.push(dayStart + m * MIN);
  return out;
}

/** The visit that is on now or comes next on the open day, if any. */
export function nextUp(agenda: ReadonlyArray<AgendaItem>, now: number): (AgendaItem & { type: 'visit' }) | null {
  for (const item of agenda) {
    if (item.type === 'visit' && item.end > now && item.booking.status !== 'completed' && item.booking.status !== 'no_show') {
      return item;
    }
  }
  return null;
}

/** Where a new entry should start: the first free half hour on the open day. */
export function firstFreeStart(agenda: ReadonlyArray<AgendaItem>, day: Date): Date | null {
  for (const item of agenda) {
    if (item.type !== 'free') continue;
    const [first] = freeSlotStarts(item, day);
    if (first !== undefined) return new Date(first);
  }
  return null;
}

/** Days since 1 Jan 1970 by the Tashkent calendar: one whole number for each day, in order. */
export function dayNumber(d: Date): number {
  const from = tzDate(1970, 0, 1).getTime();
  const to = tzDate(tz.year(d), tz.month(d), tz.date(d)).getTime();
  return Math.round((to - from) / 86_400_000);
}

/** The Tashkent day at midnight for a number from `dayNumber`. */
export function fromDayNumber(n: number): Date {
  return tzDate(1970, 0, 1 + n);
}
