// A barber's `workingHours` is free text. These helpers read the time ranges in
// it, written in 24-hour or AM/PM form. `parseWorkingWindow` is mirrored by
// backend/api/utils/bookingRules.ts, so app and API agree on bookable hours.

export interface WorkingWindow {
  openMinutes: number; // minutes since midnight
  closeMinutes: number;
}

const TIME = String.raw`(\d{1,2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?`;
const RANGE = new RegExp(`${TIME}\\s*[-–—]\\s*${TIME}`, 'gi');
const DAY_MINUTES = 24 * 60;

function minutesOf(hour: string, minute: string | undefined, half: string | undefined): number | null {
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

/** Every readable range in the text, in the order written. */
export function parseTimeRanges(text: unknown): WorkingWindow[] {
  if (typeof text !== 'string') return [];
  const ranges: WorkingWindow[] = [];
  for (const [, oh, om, oHalf, ch, cm, cHalf] of text.matchAll(RANGE)) {
    const openMinutes = minutesOf(oh!, om, oHalf);
    let closeMinutes = minutesOf(ch!, cm, cHalf);
    // "12:00 AM" as a closing time is the end of the day.
    if (closeMinutes === 0 && cHalf) closeMinutes = DAY_MINUTES;
    if (openMinutes === null || closeMinutes === null) continue;
    if (closeMinutes > openMinutes) ranges.push({ openMinutes, closeMinutes });
  }
  return ranges;
}

/** The opening window, only when the text holds exactly one readable range. */
export function parseWorkingWindow(text: unknown): WorkingWindow | null {
  const ranges = parseTimeRanges(text);
  return ranges.length === 1 ? ranges[0]! : null;
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** `HH:MM - HH:MM` when the text is understood, otherwise the text as written. */
export function formatWorkingHours(text: string): string {
  const window = parseWorkingWindow(text);
  // Anything beside the times (days, notes) must not be dropped.
  const onlyTimes = !/[^\d\s:.apm–—-]/i.test(text);
  return window && onlyTimes
    ? `${clock(window.openMinutes)} - ${clock(window.closeMinutes)}`
    : text;
}
