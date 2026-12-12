/**
 * The business runs in Uzbekistan (Asia/Tashkent) while the server runs in UTC.
 * Uzbekistan has no daylight saving time, so a fixed offset is exact and does
 * not depend on the ICU data of the runtime.
 */
export const TASHKENT_OFFSET_MINUTES = 5 * 60;

const OFFSET_MS = TASHKENT_OFFSET_MINUTES * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** The instant shifted so that its UTC getters return Tashkent wall-clock values. */
function toWallClock(instant: string | Date): Date {
  return new Date(new Date(instant).getTime() + OFFSET_MS);
}

/** `YYYY-MM-DD` of the instant as seen in Tashkent. */
export function tashkentDay(instant: string | Date): string {
  return toWallClock(instant).toISOString().slice(0, 10);
}

/** Day of the week as seen in Tashkent: 0 is Sunday, 6 is Saturday. */
export function tashkentWeekday(instant: string | Date): number {
  return toWallClock(instant).getUTCDay();
}

/** Minutes since Tashkent midnight. */
export function tashkentMinutesOfDay(instant: string | Date): number {
  const d = toWallClock(instant);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** UTC bounds `[start, end)` of a Tashkent calendar day given as `YYYY-MM-DD…`. */
export function tashkentDayRange(date: string): { start: string; end: string } {
  const day = date.slice(0, 10);
  const startMs = Date.parse(`${day}T00:00:00.000Z`) - OFFSET_MS;
  return {
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + DAY_MS).toISOString(),
  };
}

const MONTHS = {
  uz: [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ],
  ru: [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
} as const;

/**
 * Day, month and time as people write them in messages, in Tashkent time:
 * `28-noyabr, 14:00` in Uzbek, `28 ноября, 14:00` in Russian. No year: pushes
 * are about the coming days.
 */
export function formatTashkentDateTime(
  instant: string | Date,
  locale: 'uz' | 'ru' = 'uz'
): string {
  const iso = toWallClock(instant).toISOString();
  const day = Number(iso.slice(8, 10));
  const month = MONTHS[locale][Number(iso.slice(5, 7)) - 1];
  const time = iso.slice(11, 16);
  return locale === 'ru'
    ? `${day} ${month}, ${time}`
    : `${day}-${month}, ${time}`;
}
