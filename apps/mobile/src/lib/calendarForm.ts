// Small helpers for the screens that add to the calendar.

import { suggestedStart, openingWindow, occupiedMinutes, type CalendarBooking } from './calendarDay';

/** The start passed in the link, else the next free half hour today. */
export function startFrom(ts: string | undefined, workingHours?: unknown): Date {
  const parsed = ts ? new Date(ts) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) return parsed;
  return suggestedStart(new Date(), openingWindow(workingHours));
}

/** `ts` is an instant, so it travels in a link as an ISO string. */
export function startParam(start: Date): string {
  return start.toISOString();
}

/** The reschedule screen for one booking, with what it needs to open. */
export function rescheduleLink(b: CalendarBooking, name: string) {
  return {
    pathname: '/(barber)/reschedule',
    params: { id: b.bookingId, ts: b.timestamp, minutes: String(occupiedMinutes(b)), name },
  } as never;
}
