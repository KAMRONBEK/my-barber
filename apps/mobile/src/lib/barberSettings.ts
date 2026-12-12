// Rules for the barber's own profile editors, kept free of React so they can be
// unit-tested. The API validates again and has the final say.

import { formatWorkingHours } from '@my-barber/types';
import type { QueryClient } from '@tanstack/react-query';
import type { ApiService } from './api';
import type { BarberProfile } from './auth';
import type { PickedLocation } from './locationPicker';
import { extractBarberCoordinate, formatBarberAddress, type BarberLocationWire } from './maps';
import { localFromPhone, phoneFromLocal } from './phone';
import { queryKeys } from './query';
import { minutesOf } from './signupForm';
import { tz } from './tashkent';

export interface BarberSettingsValues {
  firstName: string;
  lastName: string;
  /** The nine digits after +998; empty for a number stored in another format */
  phone: string;
  address: string;
  /** `HH:MM`; empty when the stored hours are free text */
  opensAt: string;
  closesAt: string;
  /** Weekdays the barber does not work, 0 is Sunday */
  daysOff: number[];
}

export type BarberSettingsErrors = Partial<Record<Exclude<keyof BarberSettingsValues, 'daysOff'>, string>>;

export interface BarberSettingsUpdate {
  firstName: string;
  lastName: string;
  phone?: string;
  /** Proves a changed phone number; from the code screen. */
  verificationToken?: string;
  workingHours?: string;
  daysOff?: number[];
  location?: BarberLocationWire;
}

/** The form's two time fields, left blank for text it would not keep whole. */
function hoursFrom(workingHours: string | undefined): [string, string] {
  const match = formatWorkingHours(workingHours ?? '').match(
    /^\s*(\d{2}):(\d{2}) - (\d{2}):(\d{2})\s*$/,
  );
  if (!match) return ['', ''];
  return [`${match[1]}:${match[2]}`, `${match[3]}:${match[4]}`];
}

export function settingsValuesFrom(barber: BarberProfile): BarberSettingsValues {
  const [opensAt, closesAt] = hoursFrom(barber.workingHours);
  return {
    firstName: barber.firstName ?? '',
    lastName: barber.lastName ?? '',
    phone: localFromPhone(barber.phone ?? '') ?? '',
    address: formatBarberAddress(barber.location) ?? '',
    opensAt,
    closesAt,
    daysOff: [...(barber.daysOff ?? [])].sort((a, b) => a - b),
  };
}

/** Sends the names always and everything else only when the barber changed it. */
export function buildBarberUpdate(
  values: BarberSettingsValues,
  barber: BarberProfile,
  point: PickedLocation | null,
):
  | { ok: true; body: BarberSettingsUpdate }
  | { ok: false; errors: BarberSettingsErrors } {
  const before = settingsValuesFrom(barber);
  const errors: BarberSettingsErrors = {};
  const body: BarberSettingsUpdate = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
  };
  if (!body.firstName) errors.firstName = 'signup.errors.required';

  if (values.phone !== before.phone) {
    const phone = phoneFromLocal(values.phone);
    if (phone) body.phone = phone;
    else errors.phone = 'signup.errors.phone';
  }

  if (values.opensAt !== before.opensAt || values.closesAt !== before.closesAt) {
    const opens = minutesOf(values.opensAt);
    const closes = minutesOf(values.closesAt);
    if (opens === null) errors.opensAt = 'signup.errors.time';
    if (closes === null || (opens !== null && closes <= opens)) {
      errors.closesAt = 'signup.errors.time';
    }
    body.workingHours = `${values.opensAt} - ${values.closesAt}`;
  }

  const daysOff = [...values.daysOff].sort((a, b) => a - b);
  if (daysOff.join() !== before.daysOff.join()) body.daysOff = daysOff;

  const address = values.address.trim();
  if (point || address !== before.address) {
    // A typed correction keeps the map point; moving it takes a new pick.
    const coords = point
      ? { latitude: point.latitude, longitude: point.longitude }
      : extractBarberCoordinate(barber.location);
    if (!address) errors.address = 'signup.errors.required';
    else body.location = coords ? { address, coords } : address.slice(0, 100);
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, body };
}

/** Saved services the barber removed in the editor. */
export function removedServiceIds(saved: ApiService[], edited: ApiService[]): string[] {
  const kept = new Set(edited.map((s) => s.id));
  return saved.filter((s) => !kept.has(s.id)).map((s) => s.id);
}

export function hasIncompleteService(services: ApiService[]): boolean {
  return services.some((s) => !s.name.trim() || !s.durationMinutes);
}

/** Message for a failed save: no connection reads differently from a refusal. */
export function saveErrorKey(error: unknown): string {
  const answered = Boolean((error as { response?: unknown } | null)?.response);
  return answered ? 'common.saveFailed' : 'common.networkError';
}

/** A barber's record also feeds the client-facing lists and shop page. */
export function invalidateBarberProfile(queryClient: QueryClient): void {
  for (const queryKey of [['barber', 'me'], queryKeys.barbers, queryKeys.banner, queryKeys.favorites]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/** Monday first, as the week reads in this country. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** At most six days off: a barber who is closed all week is not a barber to book. */
export const MAX_DAYS_OFF = 6;

/** Turns a weekday off or on; a seventh day off is not allowed. */
export function toggleDayOff(daysOff: number[], day: number): number[] {
  if (daysOff.includes(day)) return daysOff.filter((d) => d !== day);
  if (daysOff.length >= MAX_DAYS_OFF) return daysOff;
  return [...daysOff, day];
}

/** The visits the API named when it refused a day off, as the short dates to show. */
export function conflictDates(
  conflicts: ReadonlyArray<{ timestamp: string }>,
  limit = 4,
): string {
  const shown = conflicts.slice(0, limit).map((c) => {
    const d = new Date(c.timestamp);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(tz.date(d))}.${p(tz.month(d) + 1)} ${p(tz.hours(d))}:${p(tz.minutes(d))}`;
  });
  const more = conflicts.length > limit ? ` +${conflicts.length - limit}` : '';
  return `${shown.join(', ')}${more}`;
}
