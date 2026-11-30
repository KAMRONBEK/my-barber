// Sizes the barber page needs so that nothing overlaps or jumps while scrolling
// and switching tabs.

export const COVER_HEIGHT = 380;
/** The name and title, measured up from the bottom of the cover. */
const NAME_BLOCK_HEIGHT = 80;
/** The fixed header below the status bar. */
const HEADER_CONTENT_HEIGHT = 64;
/** The tab switcher together with the space above it. */
const TAB_SWITCH_HEIGHT = 62;
const HEADER_FADE_DISTANCE = 90;

export const shopHeaderHeight = (insetTop: number) => insetTop + HEADER_CONTENT_HEIGHT;

/**
 * Scroll offsets between which the header turns solid. It is fully solid before
 * the barber's name reaches it, so the two are never drawn over each other.
 */
export function headerSolidRange(insetTop: number): [number, number] {
  const end = COVER_HEIGHT - NAME_BLOCK_HEIGHT - shopHeaderHeight(insetTop);
  return [end - HEADER_FADE_DISTANCE, end];
}

/**
 * The least height of a tab's content: enough to fill the screen under the tab
 * switcher, so switching to a short tab does not pull the page back up.
 */
export function tabContentMinHeight(windowHeight: number, insetTop: number): number {
  return Math.max(0, windowHeight - shopHeaderHeight(insetTop) - TAB_SWITCH_HEIGHT);
}
