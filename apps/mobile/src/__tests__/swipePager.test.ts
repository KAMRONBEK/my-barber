import { settledIndex } from '../lib/swipe';

const base = { index: 0, count: 2, width: 400, translation: 0, velocity: 0 };

describe('settledIndex', () => {
  it('stays when the drag was short and slow', () => {
    expect(settledIndex({ ...base, translation: -50, velocity: -100 })).toBe(0);
  });

  it('goes to the next page after a long drag to the left', () => {
    expect(settledIndex({ ...base, translation: -150, velocity: -100 })).toBe(1);
  });

  it('goes back after a long drag to the right', () => {
    expect(settledIndex({ ...base, index: 1, translation: 150, velocity: 100 })).toBe(0);
  });

  it('counts a quick flick even when the finger barely moved', () => {
    expect(settledIndex({ ...base, translation: -30, velocity: -900 })).toBe(1);
  });

  it('never leaves the first or the last page', () => {
    expect(settledIndex({ ...base, translation: 300, velocity: 900 })).toBe(0);
    expect(settledIndex({ ...base, index: 1, translation: -300, velocity: -900 })).toBe(1);
  });

  it('walks one page at a time through three', () => {
    expect(settledIndex({ ...base, count: 3, index: 1, translation: -300, velocity: -900 })).toBe(2);
    expect(settledIndex({ ...base, count: 3, index: 1, translation: 300, velocity: 900 })).toBe(0);
  });
});
