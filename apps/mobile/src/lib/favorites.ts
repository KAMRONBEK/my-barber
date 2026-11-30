import type { ApiBarberFull } from './api';

/**
 * The saved list as it will be once the server agrees, so the heart answers
 * the tap at once. A barber can only be added when their card is at hand.
 */
export function withFavorite(
  list: ApiBarberFull[],
  barberId: string,
  saved: boolean,
  barber?: ApiBarberFull,
): ApiBarberFull[] {
  const present = list.some((b) => b.id === barberId);
  if (!saved) return present ? list.filter((b) => b.id !== barberId) : list;
  return present || !barber ? list : [...list, barber];
}
