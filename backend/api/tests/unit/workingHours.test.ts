/* eslint-env jest */
import { parseWorkingWindow } from '../../utils/bookingRules';

// The same cases as apps/mobile/src/__tests__/workingHours.test.ts.
const READABLE = [
  ['09:00 - 18:00', 540, 1080],
  ['Mon-Sat 09:00 – 18:00', 540, 1080],
  ['9:00 AM - 6:00 PM', 540, 1080],
  ['9 am - 6 pm', 540, 1080],
  ['12:00 PM - 12:00 AM', 720, 1440],
  ['00:00 - 24:00', 0, 1440],
] as const;

describe('working hours', () => {
  it.each(READABLE)('reads %s', (text, open, close) => {
    expect(parseWorkingWindow(text)).toEqual({ open, close });
  });

  it('claims nothing about unclear text', () => {
    for (const text of ['9-5', '09:00-13:00, 14:00-18:00', '18:00 - 09:00', '13 PM - 18 PM', 'call me', '']) {
      expect(parseWorkingWindow(text)).toBeNull();
    }
  });
});
