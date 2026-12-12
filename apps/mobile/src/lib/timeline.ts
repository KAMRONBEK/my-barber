import { tz } from './tashkent';
// Which bookings a barber view covers.

const FIRST_HOUR = 9;
const LAST_HOUR = 20;

/** 09:00 – 20:00, stretched so that no booking falls outside the view. */
export function timelineHours(bookingHours: number[]): number[] {
  const first = Math.min(FIRST_HOUR, ...bookingHours);
  const last = Math.max(LAST_HOUR, ...bookingHours);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

export function isSameMonth(a: Date, b: Date): boolean {
  return tz.year(a) === tz.year(b) && tz.month(a) === tz.month(b);
}
