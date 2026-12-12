import type { Response } from 'express';

const BOOKING_ERRORS = {
  INVALID_TIME: [400, 'Booking time is not a valid date and time'],
  PAST_TIME: [400, 'Booking time is in the past'],
  OUTSIDE_WORKING_HOURS: [400, 'Barber does not work at this time'],
  DAY_OFF: [400, 'Barber does not work on this day'],
  INVALID_SERVICES: [400, 'Selected services are not offered by this barber'],
  BARBER_NOT_AVAILABLE: [404, 'Barber is not available for booking'],
  TOO_MANY_REQUESTS: [409, 'Too many requests are waiting for an answer'],
  SLOT_TAKEN: [409, 'This time is already booked'],
  NOT_STARTED: [409, 'Booking has not started yet'],
  RESCHEDULE_TOO_LATE: [409, 'Too late to move this booking'],
  RESCHEDULE_LIMIT: [409, 'This booking was already moved'],
  ACCOUNT_BLOCKED: [403, 'Account blocked'],
} as const;

export type BookingErrorCode = keyof typeof BOOKING_ERRORS;

/** A booking rule the request broke; routes turn it into `{ ok, error, code }`. */
export class BookingError extends Error {
  readonly status: number;

  constructor(readonly code: BookingErrorCode) {
    super(BOOKING_ERRORS[code][1]);
    this.name = 'BookingError';
    this.status = BOOKING_ERRORS[code][0];
  }
}

/** Respond to a broken booking rule. Returns false for any other error. */
export function sendBookingError(res: Response, error: unknown): boolean {
  if (!(error instanceof BookingError)) return false;
  res
    .status(error.status)
    .json({ ok: false, error: error.message, code: error.code });
  return true;
}
