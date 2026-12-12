import { tz, tzDate, tzMinutesOfDay } from '../lib/tashkent';
import { deriveSlots } from '../lib/slots';
import { atMinutes, dayKey, localDayStart } from '../lib/calendarDay';

// Run under any TZ (CI sets several); every expectation is about Tashkent.
describe('Tashkent time', () => {
  it('reads the Tashkent calendar fields of an instant', () => {
    const d = new Date('2026-12-12T20:30:00Z'); // 01:30 on the 13th in Tashkent
    expect([tz.year(d), tz.month(d), tz.date(d), tz.hours(d), tz.minutes(d)]).toEqual([2026, 11, 13, 1, 30]);
    expect(tz.day(d)).toBe(0); // Sunday
    expect(tzMinutesOfDay(d)).toBe(90);
  });

  it('builds instants on Tashkent time and rolls fields over', () => {
    expect(tzDate(2026, 11, 13, 10, 0).toISOString()).toBe('2026-12-13T05:00:00.000Z');
    expect(tzDate(2026, 2, 0).toISOString()).toBe('2026-02-27T19:00:00.000Z'); // last day of February
  });

  it('keeps the day and the slot times Tashkent ones', () => {
    const late = new Date('2026-12-12T20:30:00Z');
    expect(dayKey(late)).toBe('2026-12-13');
    expect(localDayStart(late).toISOString()).toBe('2026-12-12T19:00:00.000Z');
    expect(atMinutes(late, 9 * 60).toISOString()).toBe('2026-12-13T04:00:00.000Z');
  });

  it('offers slots inside the working hours in Tashkent', () => {
    const slots = deriveSlots({
      day: tzDate(2026, 11, 14),
      totalMinutes: 30,
      existing: [],
      working: { openMinutes: 9 * 60, closeMinutes: 10 * 60 },
      stepMinutes: 30,
      now: tzDate(2026, 11, 1),
    });
    expect(slots.map((s) => s.startAt.toISOString())).toEqual([
      '2026-12-14T04:00:00.000Z',
      '2026-12-14T04:30:00.000Z',
    ]);
  });
});
