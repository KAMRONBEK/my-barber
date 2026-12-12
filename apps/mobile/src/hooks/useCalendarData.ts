// The barber's bookings and blocked time around a day. One request covers the
// whole month (and the weeks that touch it), so the week strip, the list and
// the month sheet read the same data and swiping between weeks never shows an
// empty day while the next window loads.

import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getBarberBookingsRange } from '../lib/api';
import { monthWindow, type CalendarBooking } from '../lib/calendarDay';
import { useAuthStore } from '../lib/auth';
import { tz, tzDate } from '../lib/tashkent';

const NONE: CalendarBooking[] = [];

export function useCalendarData(day: Date) {
  const enabled = !!useAuthStore((s) => s.token);
  const year = tz.year(day);
  const month = tz.month(day);
  const window = useMemo(() => monthWindow(tzDate(year, month, 15)), [year, month]);

  const query = useQuery({
    // Starts with 'barber-bookings', so every existing invalidation reaches it.
    queryKey: ['barber-bookings', 'range', window.key],
    queryFn: () => getBarberBookingsRange(window.from, window.to),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  });

  return {
    bookings: (query.data as CalendarBooking[] | undefined) ?? NONE,
    /** True until the first window has arrived. */
    loading: query.isPending,
    error: query.isError && !query.data,
    refetch: query.refetch,
    isFetching: query.isFetching,
  };
}
