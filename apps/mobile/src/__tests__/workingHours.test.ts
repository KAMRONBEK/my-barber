import { formatWorkingHours, parseWorkingWindow } from '@my-barber/types';
import { settingsValuesFrom } from '../lib/barberSettings';
import { openState } from '../lib/openState';
import { deriveSlots, workingWindowForWeekday } from '../lib/slots';
import type { BarberProfile } from '../lib/auth';
import { tz, tzDate } from '../lib/tashkent';

// The same cases as backend/api/tests/unit/workingHours.test.ts.
const READABLE = [
  ['09:00 - 18:00', 540, 1080],
  ['Mon-Sat 09:00 – 18:00', 540, 1080],
  ['9:00 AM - 6:00 PM', 540, 1080],
  ['9 am - 6 pm', 540, 1080],
  ['12:00 PM - 12:00 AM', 720, 1440],
  ['00:00 - 24:00', 0, 1440],
] as const;

describe('working hours', () => {
  it.each(READABLE)('reads %s', (text, openMinutes, closeMinutes) => {
    expect(parseWorkingWindow(text)).toEqual({ openMinutes, closeMinutes });
  });

  it('claims nothing about unclear text', () => {
    for (const text of ['9-5', '09:00-13:00, 14:00-18:00', '18:00 - 09:00', '13 PM - 18 PM', 'call me', '']) {
      expect(parseWorkingWindow(text)).toBeNull();
    }
  });

  it('offers no time after an AM/PM closing', () => {
    const day = tzDate(2099, 2, 2);
    const slots = deriveSlots({
      day,
      totalMinutes: 60,
      existing: [],
      working: workingWindowForWeekday(tz.day(day), '9:00 AM - 6:00 PM'),
      now: day,
    });
    expect(tz.hours(slots[0]!.startAt)).toBe(9);
    const last = slots[slots.length - 1]!.endAt;
    expect([tz.hours(last), tz.minutes(last)]).toEqual([18, 0]);
  });

  it('spans a split day', () => {
    expect(workingWindowForWeekday(1, '09:00-13:00, 14:00-18:00')).toEqual({
      openMinutes: 540,
      closeMinutes: 1080,
    });
  });

  it('knows when an AM/PM barber is closed', () => {
    // 19:00 in Tashkent
    expect(openState('9:00 AM - 6:00 PM', new Date(Date.UTC(2026, 10, 30, 14)))).toBe('closed');
  });

  it('shows one clock format without dropping other words', () => {
    expect(formatWorkingHours('9:00 AM - 6:00 PM')).toBe('09:00 - 18:00');
    expect(formatWorkingHours('Mon-Sat 09:00 – 18:00')).toBe('Mon-Sat 09:00 – 18:00');
    expect(formatWorkingHours('har kuni')).toBe('har kuni');
  });

  it('fills the barber settings form from AM/PM hours', () => {
    const barber = { workingHours: '9:00 AM - 6:00 PM', phone: '' } as BarberProfile;
    expect(settingsValuesFrom(barber)).toMatchObject({ opensAt: '09:00', closesAt: '18:00' });
  });
});
