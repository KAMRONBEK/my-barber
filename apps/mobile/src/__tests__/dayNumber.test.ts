import { addLocalDays, dayNumber, fromDayNumber } from '../lib/calendarDay';
import { tz, tzDate } from '../lib/tashkent';

describe('dayNumber', () => {
  it('counts days in order, one for each local day', () => {
    const d = tzDate(2026, 11, 2);
    expect(dayNumber(addLocalDays(d, 1))).toBe(dayNumber(d) + 1);
    expect(dayNumber(addLocalDays(d, -1))).toBe(dayNumber(d) - 1);
  });

  it('turns back into the same local day at midnight', () => {
    const d = tzDate(2026, 11, 2, 15, 40);
    const back = fromDayNumber(dayNumber(d));
    expect([tz.year(back), tz.month(back), tz.date(back), tz.hours(back)]).toEqual([2026, 11, 2, 0]);
  });

  it('ignores the time of day', () => {
    expect(dayNumber(tzDate(2026, 5, 1, 0, 5))).toBe(dayNumber(tzDate(2026, 5, 1, 23, 55)));
  });

  it('stays one per day over a whole year, clock changes included', () => {
    let day = tzDate(2026, 0, 1);
    let n = dayNumber(day);
    for (let i = 0; i < 366; i++) {
      day = addLocalDays(day, 1);
      expect(dayNumber(day)).toBe(++n);
    }
  });
});
