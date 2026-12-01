// How far a sideways drag has to go, or how fast it has to flick, to change page.

/** How much of a page's width the finger must cover, or how fast it must flick. */
const DISTANCE_RATIO = 0.22;
const FLICK_SPEED = 520;
/** Past the first or last page the content follows only this much of the finger. */
export const EDGE_GIVE = 0.25;

/** The page a drag ends on. Pure, so the feel can be tested without a finger. */
export function settledIndex(opts: {
  index: number;
  count: number;
  translation: number;
  velocity: number;
  width: number;
}): number {
  'worklet';
  const { index, count, translation, velocity, width } = opts;
  const far = Math.abs(translation) > width * DISTANCE_RATIO;
  const fast = Math.abs(velocity) > FLICK_SPEED;
  // The sign of the movement is the direction; a flick against a short drag still counts.
  const direction = fast ? Math.sign(velocity) : far ? Math.sign(translation) : 0;
  const next = index - direction;
  return Math.max(0, Math.min(count - 1, next));
}
