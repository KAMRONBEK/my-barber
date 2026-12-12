import { useQuery } from '@tanstack/react-query';
import { getBarber, getBarbers, type ApiBarberFull } from '../lib/api';
import { queryKeys, STALE } from '../lib/query';

/**
 * A barber by id: taken from the shared list, and asked for by id when the
 * list does not have them.
 */
export function useBarber(id: string | undefined) {
  const list = useQuery({
    queryKey: queryKeys.barbers,
    queryFn: () => getBarbers(0, 50),
    staleTime: STALE.banner,
  });
  const listed = list.data?.find((b) => b.id === id);
  const single = useQuery({
    queryKey: [...queryKeys.barbers, id],
    queryFn: () => getBarber(id as string),
    enabled: !!id && !list.isPending && !listed,
    staleTime: STALE.banner,
  });
  const barber: ApiBarberFull | undefined = listed ?? single.data ?? undefined;
  const source = listed ? list : single;
  return {
    barber,
    isLoading: !barber && (list.isLoading || single.isLoading),
    isPending: !barber && (list.isPending || (!!id && single.isPending)),
    /** The barber could not be asked for; different from there being none. */
    isError: !barber && (list.isError || single.isError),
    error: list.error ?? single.error,
    refetch: () => source.refetch(),
  };
}
