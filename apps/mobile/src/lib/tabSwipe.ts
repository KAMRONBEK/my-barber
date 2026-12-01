// What a screen with tabs hands to `StepSwipe`: where the open tab sits in the
// row, and how to move to its neighbour.

export function tabSwipeProps<T extends string>(order: readonly T[], active: T, select: (tab: T) => void) {
  const at = order.indexOf(active);
  return {
    stepKey: active as string,
    hasPrev: at > 0,
    hasNext: at >= 0 && at < order.length - 1,
    onStep: (delta: -1 | 1) => {
      const next = order[at + delta];
      if (next !== undefined) select(next);
    },
  };
}
