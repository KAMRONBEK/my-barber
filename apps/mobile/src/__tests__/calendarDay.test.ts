import {
  addMonthsClamped,
  buildAgenda,
  countsByDay,
  dayKey,
  dotsFor,
  firstFreeStart,
  freeSlotStarts,
  nextUp,
  periodOf,
  isFree,
  monthWindow,
  openingWindow,
  stepTimes,
  summarize,
  suggestedStart,
  weekStart,
  type CalendarBooking,
} from '../lib/calendarDay';
import { tz, tzDate } from '../lib/tashkent';

const day = tzDate(2026, 11, 2); // Wed 2 Dec 2026, local
const at = (h: number, m = 0, d = day) => tzDate(tz.year(d), tz.month(d), tz.date(d), h, m);
const iso = (h: number, m = 0, d = day) => at(h, m, d).toISOString();

function visit(id: string, h: number, m: number, minutes: number, extra: Partial<CalendarBooking> = {}): CalendarBooking {
  return {
    bookingId: id,
    clientFirstName: id,
    clientLastName: '',
    timestamp: iso(h, m),
    status: 'confirmed',
    services: [{ name: 'Cut', price: 100, durationMinutes: minutes }],
    ...extra,
  };
}

const block = (id: string, h: number, minutes: number): CalendarBooking => ({
  bookingId: id,
  clientFirstName: '',
  clientLastName: '',
  timestamp: iso(h),
  status: 'confirmed',
  services: [],
  kind: 'time_block',
  durationMinutes: minutes,
});

const window = { open: 9 * 60, close: 18 * 60 };
const types = (list: ReturnType<typeof buildAgenda>) =>
  list.map((i) => `${i.type}${i.type === 'free' ? `:${i.minutes}` : ''}`);

describe('day agenda', () => {
  it('puts a free window in every gap and keeps time order', () => {
    const agenda = buildAgenda({
      bookings: [visit('b', 11, 0, 75), visit('a', 10, 0, 30), block('l', 14, 60)],
      day,
      window,
      now: at(8).getTime() - 24 * 3_600_000, // another day, so no "now"
    });
    // 09:00–10:00 free, a 10:00–10:30, free 10:30–11:00, b 11:00–12:15 holds
    // 90 min (rounded up), free 12:30–14:00, lunch, free 15:00–18:00.
    expect(types(agenda)).toEqual([
      'free:60',
      'visit',
      'free:30',
      'visit',
      'free:90',
      'block',
      'free:180',
    ]);
  });

  it('starts the free time after a visit where the clients grid does', () => {
    const agenda = buildAgenda({ bookings: [visit('a', 10, 0, 45)], day, window, now: 0 });
    const free = agenda.filter((i) => i.type === 'free');
    // 45 min rounds up to 60: next free time is 11:00, not 10:45.
    expect(free[1]).toMatchObject({ start: at(11).getTime() });
  });

  it('puts "now" inside a visit that is going on, not after it', () => {
    const agenda = buildAgenda({
      bookings: [visit('a', 14, 0, 40), block('lunch', 18, 60)],
      day,
      window: { open: 9 * 60, close: 20 * 60 },
      now: at(14, 13).getTime(),
    });
    expect(agenda.some((i) => i.type === 'now')).toBe(false);
    const going = agenda.find((i) => i.type === 'visit');
    expect(going).toMatchObject({ nowAt: at(14, 13).getTime() });
    // The block later in the day is untouched.
    expect(agenda.find((i) => i.type === 'block')).not.toHaveProperty('nowAt');
  });

  it('also puts "now" inside a time block that is going on', () => {
    const agenda = buildAgenda({
      bookings: [block('lunch', 13, 60)],
      day,
      window,
      now: at(13, 20).getTime(),
    });
    expect(agenda.some((i) => i.type === 'now')).toBe(false);
    expect(agenda.find((i) => i.type === 'block')).toMatchObject({ nowAt: at(13, 20).getTime() });
  });

  it('keeps "now" as its own line between visits', () => {
    const agenda = buildAgenda({ bookings: [visit('a', 10, 0, 30), visit('b', 15, 0, 30)], day, window, now: at(12, 10).getTime() });
    expect(agenda.some((i) => i.type === 'now')).toBe(true);
    expect(agenda.filter((i) => i.type === 'visit').every((i) => !('nowAt' in i))).toBe(true);
  });

  it('keeps "now" before a visit that starts at this very minute', () => {
    const agenda = buildAgenda({ bookings: [visit('a', 14, 0, 30)], day, window: { open: 9 * 60, close: 20 * 60 }, now: at(14, 0).getTime() });
    expect(agenda.find((i) => i.type === 'visit')).not.toHaveProperty('nowAt');
    expect(agenda.some((i) => i.type === 'now')).toBe(true);
  });

  it('does not offer the past as free time today and marks now', () => {
    const agenda = buildAgenda({
      bookings: [visit('a', 15, 0, 30)],
      day,
      window,
      now: at(12, 10).getTime(),
    });
    expect(types(agenda)).toEqual(['now', 'free:150', 'visit', 'free:150']);
    expect(agenda[1]).toMatchObject({ start: at(12, 30).getTime() });
  });

  it('has no free time after closing and no marker outside opening hours', () => {
    expect(buildAgenda({ bookings: [], day, window, now: at(19).getTime() })).toEqual([]);
    const early = buildAgenda({ bookings: [], day, window, now: at(7).getTime() });
    expect(types(early)).toEqual(['free:540']);
  });

  it('stretches the day to hold a booking outside opening hours', () => {
    const agenda = buildAgenda({ bookings: [visit('late', 19, 0, 60)], day, window, now: 0 });
    expect(types(agenda)).toEqual(['free:600', 'visit']);
  });

  it('leaves out cancelled and declined bookings and other days', () => {
    const agenda = buildAgenda({
      bookings: [
        visit('x', 10, 0, 30, { status: 'cancelled' }),
        visit('y', 11, 0, 30, { status: 'declined' }),
        { ...visit('z', 12, 0, 30), timestamp: iso(12, 0, tzDate(2026, 11, 3)) },
      ],
      day,
      window,
      now: 0,
    });
    expect(types(agenda)).toEqual(['free:540']);
  });

  it('counts visits, waiting requests, free time and finished income', () => {
    const agenda = buildAgenda({
      bookings: [
        visit('a', 10, 0, 30, { status: 'completed' }),
        visit('b', 11, 0, 30, { status: 'pending_confirmation' }),
        block('l', 13, 60),
      ],
      day,
      window,
      now: 0,
    });
    expect(summarize(agenda)).toEqual({ visits: 2, pending: 1, freeMinutes: 420, income: 100 });
  });
});

describe('free time checks', () => {
  const list = [visit('a', 10, 0, 45), block('l', 13, 60)];

  it('treats a booking as holding its rounded time', () => {
    expect(isFree(list, at(10, 30).getTime(), 30)).toBe(false);
    expect(isFree(list, at(11).getTime(), 30)).toBe(true);
    expect(isFree(list, at(12, 30).getTime(), 60)).toBe(false);
    expect(isFree(list, at(12, 30).getTime(), 30)).toBe(true);
  });

  it('ignores the booking being moved', () => {
    expect(isFree(list, at(10).getTime(), 45, 'a')).toBe(true);
  });
});

describe('the week strip and month window', () => {
  it('counts what each day holds, not only the selected day', () => {
    const counts = countsByDay([
      visit('a', 10, 0, 30),
      visit('b', 11, 0, 30, { status: 'pending_confirmation' }),
      { ...visit('c', 10, 0, 30), timestamp: iso(10, 0, tzDate(2026, 11, 3)) },
      block('l', 13, 60),
    ]);
    expect(counts.get('2026-12-02')).toEqual({ visits: 2, pending: 1, blocks: 1 });
    expect(counts.get('2026-12-03')).toEqual({ visits: 1, pending: 0, blocks: 0 });
    expect(dotsFor(counts.get('2026-12-03'))).toBe(1);
    expect(dotsFor(undefined)).toBe(0);
  });

  it('moves a month without spilling into the next one', () => {
    expect(dayKey(addMonthsClamped(tzDate(2027, 0, 31), 1))).toBe('2027-02-28');
    expect(dayKey(addMonthsClamped(tzDate(2027, 2, 31), -1))).toBe('2027-02-28');
    expect(dayKey(addMonthsClamped(tzDate(2026, 11, 15), 1))).toBe('2027-01-15');
  });

  it('starts weeks on Monday', () => {
    expect(dayKey(weekStart(tzDate(2026, 11, 6)))).toBe('2026-11-30'); // Sunday
    expect(dayKey(weekStart(tzDate(2026, 11, 7)))).toBe('2026-12-07'); // Monday
  });

  it('covers the weeks around a month within what the API accepts', () => {
    for (let month = 0; month < 12; month += 1) {
      const w = monthWindow(tzDate(2026, month, 15));
      const days = (Date.parse(w.to) - Date.parse(w.from)) / 86_400_000;
      expect(days).toBeGreaterThan(28);
      expect(days).toBeLessThanOrEqual(62);
    }
    const dec = monthWindow(tzDate(2026, 11, 2));
    expect(dec).toEqual({ key: '2026-12', from: '2026-11-23', to: '2027-01-11' });
  });
});

describe('opening hours and times', () => {
  it('reads the hours and falls back to a working day', () => {
    expect(openingWindow('10:00 - 19:00')).toEqual({ open: 600, close: 1140 });
    expect(openingWindow('whenever')).toEqual({ open: 540, close: 1200 });
  });

  it('lists half-hour starts', () => {
    expect(stepTimes(9 * 60, 11 * 60)).toEqual([540, 570, 600, 630]);
    expect(stepTimes(9 * 60 + 10, 10 * 60)).toEqual([570]);
  });

  it('suggests the next half hour today and the opening time on another day', () => {
    const now = at(12, 10).getTime();
    expect(suggestedStart(day, { open: 540, close: 1080 }, now).getTime()).toBe(at(12, 30).getTime());
    expect(tz.hours(suggestedStart(tzDate(2026, 11, 3), { open: 540, close: 1080 }, now))).toBe(9);
  });
});

describe('evening and the next visit', () => {
  it('offers every half hour a free window can hold', () => {
    const slots = freeSlotStarts({ start: at(16, 30).getTime(), end: at(18).getTime() }, day);
    expect(slots).toEqual([at(16, 30).getTime(), at(17).getTime(), at(17, 30).getTime()]);
    // a window that ends mid-slot does not offer the half hour it cannot hold
    expect(freeSlotStarts({ start: at(16).getTime(), end: at(16, 45).getTime() }, day)).toEqual([at(16).getTime()]);
    expect(freeSlotStarts({ start: at(16, 10).getTime(), end: at(17).getTime() }, day)).toEqual([at(16, 30).getTime()]);
  });

  it('splits the day into morning, day and evening', () => {
    expect([9 * 60, 11 * 60 + 30, 12 * 60, 16 * 60 + 30, 17 * 60, 23 * 60].map(periodOf)).toEqual([
      'morning',
      'morning',
      'day',
      'day',
      'evening',
      'evening',
    ]);
  });

  it('finds the visit that is on now, else the next one', () => {
    const agenda = buildAgenda({
      bookings: [visit('a', 10, 0, 30), visit('b', 11, 0, 30), visit('c', 15, 0, 30, { status: 'completed' })],
      day,
      window,
      now: at(10, 10).getTime(),
    });
    expect(nextUp(agenda, at(10, 10).getTime())?.booking.bookingId).toBe('a');
    expect(nextUp(agenda, at(10, 40).getTime())?.booking.bookingId).toBe('b');
    expect(nextUp(agenda, at(12).getTime())).toBeNull();
  });
});

describe('where a new entry starts', () => {
  it('skips what is taken and lands on the first free half hour', () => {
    const agenda = buildAgenda({
      bookings: [visit('a', 16, 0, 45), visit('b', 17, 30, 30)],
      day,
      window,
      now: at(15, 34).getTime(),
    });
    // 15:34 rounds to 16:00, but 16:00 holds a visit until 17:00.
    expect(firstFreeStart(agenda, day)?.getTime()).toBe(at(17).getTime());
  });

  it('has nowhere to start on a full day', () => {
    const agenda = buildAgenda({ bookings: [visit('a', 9, 0, 540)], day, window, now: 0 });
    expect(firstFreeStart(agenda, day)).toBeNull();
  });
});

describe('a day off', () => {
  it('offers no free time but still shows what is booked', () => {
    const agenda = buildAgenda({ bookings: [visit('a', 10, 0, 30)], day, window, now: 0, dayOff: true });
    expect(types(agenda)).toEqual(['visit']);
    expect(buildAgenda({ bookings: [], day, window, now: 0, dayOff: true })).toEqual([]);
  });
});
