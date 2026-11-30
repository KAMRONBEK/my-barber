// Whether a barber is working now, from the single hours range the profile has. Unknown formats give null, and the screens then show nothing
// rather than a guess.

import { parseWorkingWindow } from '@my-barber/types';

export type OpenState = 'open' | 'closing' | 'closed';

const CLOSING_SOON_MINUTES = 60;
const TASHKENT_OFFSET_MINUTES = 5 * 60;

export function openState(
  workingHours: string | undefined,
  now: Date = new Date(),
): OpenState | null {
  const window = parseWorkingWindow(workingHours);
  if (!window) return null;
  const { openMinutes: open, closeMinutes: close } = window;

  const minutes =
    (now.getUTCHours() * 60 + now.getUTCMinutes() + TASHKENT_OFFSET_MINUTES) % (24 * 60);
  if (minutes < open || minutes >= close) return 'closed';
  return close - minutes <= CLOSING_SOON_MINUTES ? 'closing' : 'open';
}
