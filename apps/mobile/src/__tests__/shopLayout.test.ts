import {
  COVER_HEIGHT,
  headerSolidRange,
  shopHeaderHeight,
  tabContentMinHeight,
} from '../lib/shopLayout';

// Status bar heights from a small phone to the largest notch.
const INSETS = [20, 47, 59, 62];

describe('barber page header', () => {
  it.each(INSETS)('is solid before the name reaches it (inset %i)', (inset) => {
    const [start, end] = headerSolidRange(inset);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    // The top of the name block, once scrolled by `end`, is still below the header.
    expect(COVER_HEIGHT - 80 - end).toBeGreaterThanOrEqual(shopHeaderHeight(inset));
  });
});

describe('barber page tabs', () => {
  it('fill the screen under the tab switcher', () => {
    expect(tabContentMinHeight(874, 62)).toBe(874 - 126 - 62);
    expect(tabContentMinHeight(100, 62)).toBe(0);
  });
});
