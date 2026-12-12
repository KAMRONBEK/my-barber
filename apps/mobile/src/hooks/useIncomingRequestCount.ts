// How many booking requests are waiting for the barber's answer. Shares its
// query with the requests tab, so both stay in step.

import { useQuery } from '@tanstack/react-query';
import { getBarberRequests } from '../lib/api';
import { useAuthStore } from '../lib/auth';

export function useIncomingRequestCount(): number {
  const enabled = !!useAuthStore((s) => s.token);
  const { data } = useQuery({
    queryKey: ['barber-bookings', 'requests'],
    queryFn: getBarberRequests,
    staleTime: 30_000,
    enabled,
    select: (bookings) =>
      bookings.filter((b) => b.status === 'pending_confirmation').length,
  });
  return data ?? 0;
}
