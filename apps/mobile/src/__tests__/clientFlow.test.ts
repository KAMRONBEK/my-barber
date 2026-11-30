import { formatRating } from '../lib/format';
import { listBarbers } from '../lib/barberList';
import { ratingScore } from '../lib/rating';
import type { ApiBarberFull } from '../lib/api';

const barber = (firstName: string, ratingAverage: number, ratingCount: number) =>
  ({ id: firstName, firstName, lastName: '', ratingAverage, ratingCount, services: [] }) as unknown as ApiBarberFull;

describe('rating', () => {
  it('prints one decimal with a comma', () => {
    expect(formatRating(4.87)).toBe('4,9');
    expect(formatRating(5)).toBe('5,0');
  });

  it('does not let one review beat hundreds', () => {
    expect(ratingScore(5, 1)).toBeLessThan(ratingScore(4.9, 203));
    expect(ratingScore(undefined, undefined)).toBe(0);
    expect(ratingScore(4.5, undefined)).toBe(4.5);
  });

  it('sorts the list by that score', () => {
    const all = [barber('One', 5, 1), barber('Many', 4.9, 203), barber('Some', 4.8, 94)];
    expect(listBarbers(all, { filter: 'rating' }).map((b) => b.firstName)).toEqual([
      'Many',
      'Some',
      'One',
    ]);
  });
});
