// Lets a field ask the form around it to scroll it into view when focused.

import { createContext } from 'react';

export const RevealFocusedContext = createContext<(() => void) | null>(null);

/** How far to scroll so a field clears the bottom of the visible area. */
export function revealDistance(
  field: { top: number; height: number },
  area: { top: number; height: number },
  margin: number,
): number {
  return Math.max(0, field.top + field.height + margin - (area.top + area.height));
}
