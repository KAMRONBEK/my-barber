// The app reads and builds every date on Tashkent time (UTC+5, no daylight
// saving), the clock the barbers and the API work by, whatever zone the phone
// is set to. A phone set to New York still sees a 10:00 slot as 10:00 in
// Tashkent and books exactly that.
//
// Dates stay real instants; only the calendar fields are read and written
// through these helpers instead of the phone's local getters.

const OFFSET_MS = 5 * 60 * 60 * 1000;

const shifted = (d: Date) => new Date(d.getTime() + OFFSET_MS);

export const tz = {
  year: (d: Date) => shifted(d).getUTCFullYear(),
  /** 0-11, like Date#getMonth. */
  month: (d: Date) => shifted(d).getUTCMonth(),
  /** Day of the month, 1-31. */
  date: (d: Date) => shifted(d).getUTCDate(),
  /** 0 = Sunday, like Date#getDay. */
  day: (d: Date) => shifted(d).getUTCDay(),
  hours: (d: Date) => shifted(d).getUTCHours(),
  minutes: (d: Date) => shifted(d).getUTCMinutes(),
};

/**
 * `new Date(year, month, day, hours, minutes)` on Tashkent time. Fields that
 * overflow roll over the same way (day 0 is the last day of the month before).
 */
export function tzDate(
  year: number,
  month: number,
  day = 1,
  hours = 0,
  minutes = 0,
  seconds = 0,
  ms = 0,
): Date {
  return new Date(Date.UTC(year, month, day, hours, minutes, seconds, ms) - OFFSET_MS);
}

/** Minutes since Tashkent midnight. */
export function tzMinutesOfDay(d: Date): number {
  return tz.hours(d) * 60 + tz.minutes(d);
}
