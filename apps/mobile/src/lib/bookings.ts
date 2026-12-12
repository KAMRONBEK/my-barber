// Shared "completed cuts" fetcher — used by both the profile screen's stat
// tile (derives a count) and cuts-history.tsx (renders the full list). They
// MUST share one query key; using the same key with two different query
// functions (array vs. count) previously meant whichever screen fetched
// first poisoned the other's cache entry with the wrong shape.

import type { QueryClient } from '@tanstack/react-query';
import { CLIENT_RESCHEDULE_CUTOFF_HOURS, CLIENT_RESCHEDULE_LIMIT } from '@my-barber/config';
import { api } from './api';

// The wire contract has no embedded barber display info, only barber_id —
// callers resolve the name client-side against /client/barbers.
export interface CutHistoryItem {
  id: string;
  timestamp: string;
  barber_id: string;
  services?: Array<{ name: string; price: number }>;
}

export const COMPLETED_CUTS_QUERY_KEY = ['bookings', 'completed'] as const;

// Cursor page — the array lives under data.items, not data directly (see
// BookingHistoryScreen.tsx for why).
export async function fetchCompletedCuts(): Promise<CutHistoryItem[]> {
  const r = await api.get<{ ok: boolean; data: { items: CutHistoryItem[] } }>(
    '/client/bookings',
    { params: { status: 'completed' } },
  );
  return r.data.data?.items ?? [];
}

/** One entry of the client's own booking history. */
export interface ClientBooking {
  id: string;
  timestamp: string;
  status: string;
  barber_id: string;
  cancellation_reason?: string | null;
  /** Set when the booking was moved: the time it had before. */
  previous_timestamp?: string | null;
  /** How many times the client has moved it. */
  client_reschedule_count?: number;
  reviewed?: boolean;
  services?: Array<{ name: string; price: number; durationMinutes?: number }>;
}

// The home banner and the bookings list read the same cache entry.
export const UPCOMING_QUERY_KEY = ['bookings', 'upcoming'] as const;
export const PAST_QUERY_KEY = ['bookings', 'past'] as const;

export async function fetchClientBookings(
  status: 'upcoming' | 'past',
): Promise<ClientBooking[]> {
  const items: ClientBooking[] = [];
  let cursor: string | undefined;
  // The server pages the history; a cap keeps a bad cursor from looping.
  for (let page = 0; page < 10; page += 1) {
    const r = await api.get<{
      ok: boolean;
      data: { items: ClientBooking[]; next_cursor?: string | null };
    }>('/client/bookings', { params: { status, limit: 50, cursor } });
    items.push(...(r.data.data?.items ?? []));
    cursor = r.data.data?.next_cursor ?? undefined;
    if (!cursor) break;
  }
  return items;
}

const MOVABLE_STATUSES = new Set(['pending_confirmation', 'confirmed', 'rescheduled']);

/**
 * Whether the client may still move this booking: it is alive, has not been
 * moved by them already, and there is time before it starts. The server checks
 * the same rules; this only decides whether to offer the button.
 */
export function canClientReschedule(item: ClientBooking, now: number = Date.now()): boolean {
  if (!MOVABLE_STATUSES.has(item.status)) return false;
  if ((item.client_reschedule_count ?? 0) >= CLIENT_RESCHEDULE_LIMIT) return false;
  const hoursLeft = (new Date(item.timestamp).getTime() - now) / 3_600_000;
  return hoursLeft >= CLIENT_RESCHEDULE_CUTOFF_HOURS;
}

/** Moved by the client and waiting for the barber to answer. */
export function waitsForNewTime(item: ClientBooking): boolean {
  return item.status === 'pending_confirmation' && !!item.previous_timestamp;
}

/** The soonest visit that is still ahead. */
export function nextBooking(
  items: ClientBooking[],
  now: number = Date.now(),
): ClientBooking | null {
  return (
    items
      .filter((b) => b.status !== 'cancelled' && new Date(b.timestamp).getTime() >= now)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))[0] ?? null
  );
}

/** The API lists bookings newest first; cached lists keep that order. */
function withBooking(items: ClientBooking[], booking: ClientBooking): ClientBooking[] {
  return [booking, ...items.filter((b) => b.id !== booking.id)].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );
}

/**
 * Puts a booking the server just accepted into the cached list, so it is there
 * the moment the list opens. A list that was never loaded is left to load.
 */
export async function showCreatedBooking(
  queryClient: QueryClient,
  booking: ClientBooking,
): Promise<void> {
  // A request sent before the booking existed must not overwrite it.
  await queryClient.cancelQueries({ queryKey: ['bookings'] });
  queryClient.setQueryData<ClientBooking[]>(
    UPCOMING_QUERY_KEY,
    (items) => items && withBooking(items, booking),
  );
  void queryClient.invalidateQueries({ queryKey: ['bookings'] });
}

/** Moves a booking the server just cancelled from "upcoming" to "past". */
export async function showCancelledBooking(
  queryClient: QueryClient,
  bookingId: string,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ['bookings'] });
  const cancelled = queryClient
    .getQueryData<ClientBooking[]>(UPCOMING_QUERY_KEY)
    ?.find((b) => b.id === bookingId);
  queryClient.setQueryData<ClientBooking[]>(UPCOMING_QUERY_KEY, (items) =>
    items?.filter((b) => b.id !== bookingId),
  );
  if (cancelled) {
    queryClient.setQueryData<ClientBooking[]>(
      PAST_QUERY_KEY,
      (items) =>
        items &&
        withBooking(items, { ...cancelled, status: 'cancelled', cancellation_reason: null }),
    );
  }
  void queryClient.invalidateQueries({ queryKey: ['bookings'] });
}

export type ListState = 'loading' | 'error' | 'empty' | 'list';

/**
 * What a list should show. "Empty" is only claimed once the data has arrived,
 * and a failed background refresh keeps what is already on screen.
 */
export function listState(input: {
  count: number;
  isPending: boolean;
  isError: boolean;
}): ListState {
  if (input.count > 0) return 'list';
  if (input.isError) return 'error';
  return input.isPending ? 'loading' : 'empty';
}
