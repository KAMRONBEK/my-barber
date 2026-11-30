// Keeps the barber's "mark the visit" reminders in step with their bookings.

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getBarberBookings } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { syncCompletionReminders } from '../lib/completionReminders';

export function useCompletionReminders(): void {
  const enabled = !!useAuthStore((s) => s.token);
  const { data } = useQuery({
    queryKey: ['barber-bookings'],
    queryFn: () => getBarberBookings(),
    staleTime: 30_000,
    enabled,
  });

  useEffect(() => {
    if (data) void syncCompletionReminders(data);
  }, [data]);
}
