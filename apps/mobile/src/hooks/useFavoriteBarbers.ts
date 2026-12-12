// Shared favorites state — backs the heart toggle on BarberShopScreen and
// SearchScreen, and the "Saqlangan" list on the profile screen. The list
// changes on the tap itself; a failed request puts it back.

import { useRef } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addFavoriteBarber,
  getFavoriteBarbers,
  removeFavoriteBarber,
  type ApiBarberFull,
} from '../lib/api';
import { withFavorite } from '../lib/favorites';
import { queryKeys } from '../lib/query';
import { useAuthStore } from '../lib/auth';

export interface UseFavoriteBarbersResult {
  favorites: ApiBarberFull[];
  favoriteIds: Set<string>;
  isLoading: boolean;
  toggleFavorite: (barberId: string) => void;
}

interface Toggle {
  barberId: string;
  saved: boolean;
}

const MUTATION_KEY = ['favorite-toggle'] as const;

export function useFavoriteBarbers(): UseFavoriteBarbersResult {
  const queryClient = useQueryClient();
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  // One request per barber at a time, so the server sees taps in order.
  const inFlight = useRef(new Set<string>());

  const query = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: getFavoriteBarbers,
    staleTime: 60 * 1000,
    enabled: !!token,
  });

  const favorites = query.data ?? [];
  const favoriteIds = new Set(favorites.map((b) => b.id));

  function apply(barberId: string, saved: boolean, barber?: ApiBarberFull) {
    queryClient.setQueryData<ApiBarberFull[]>(queryKeys.favorites, (list) =>
      withFavorite(list ?? [], barberId, saved, barber),
    );
  }

  const mutation = useMutation({
    mutationKey: MUTATION_KEY,
    mutationFn: ({ barberId, saved }: Toggle) =>
      saved ? addFavoriteBarber(barberId) : removeFavoriteBarber(barberId),
    onMutate: async ({ barberId, saved }) => {
      const barber = [
        ...(queryClient.getQueryData<ApiBarberFull[]>(queryKeys.barbers) ?? []),
        ...(queryClient.getQueryData<ApiBarberFull[]>(queryKeys.favorites) ?? []),
      ].find((b) => b.id === barberId);
      apply(barberId, saved, barber);
      // A list already on its way would undo the change.
      await queryClient.cancelQueries({ queryKey: queryKeys.favorites });
      return { barber };
    },
    onError: (_error, { barberId, saved }, context) => apply(barberId, !saved, context?.barber),
    onSettled: (_data, _error, { barberId }) => {
      inFlight.current.delete(barberId);
      // The last request to finish fetches the server's list.
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      }
    },
  });

  function toggleFavorite(barberId: string) {
    // Saving a barber needs an account.
    if (!token) {
      router.push('/(auth)/signup' as any);
      return;
    }
    if (inFlight.current.has(barberId)) return;
    inFlight.current.add(barberId);
    mutation.mutate({ barberId, saved: !favoriteIds.has(barberId) });
  }

  return {
    favorites,
    favoriteIds,
    isLoading: query.isLoading,
    toggleFavorite,
  };
}
