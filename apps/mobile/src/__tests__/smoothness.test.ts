import { describe, expect, it } from '@jest/globals';
import type { ApiBarberFull } from '../lib/api';
import { withFavorite } from '../lib/favorites';
import { photoSource } from '../lib/photoSource';
import { firstDayWithTimes } from '../lib/slots';
import { tzDate } from '../lib/tashkent';

const barber = (id: string) => ({ id }) as ApiBarberFull;
const ids = (list: ApiBarberFull[]) => list.map((b) => b.id);

describe('withFavorite', () => {
  it('adds and removes at once', () => {
    expect(ids(withFavorite([barber('a')], 'b', true, barber('b')))).toEqual(['a', 'b']);
    expect(ids(withFavorite([barber('a'), barber('b')], 'a', false))).toEqual(['b']);
  });

  it('keeps the list when there is nothing to change', () => {
    const list = [barber('a')];
    expect(withFavorite(list, 'a', true, barber('a'))).toBe(list);
    expect(withFavorite(list, 'b', false)).toBe(list);
    // Without the card there is nothing to show yet.
    expect(withFavorite(list, 'b', true)).toBe(list);
  });
});

describe('photoSource', () => {
  const path = 'https://bucket.example.com/barbers/1/avatar/f.jpg';

  it('caches a signed link by its path', () => {
    const uri = `${path}?X-Amz-Algorithm=a&X-Amz-Signature=abc`;
    expect(photoSource(uri)).toEqual({ uri, cacheKey: path });
  });

  it('leaves other links as they are', () => {
    expect(photoSource(path)).toEqual({ uri: path });
    // Here the query may be what tells pictures apart.
    expect(photoSource(`${path}?id=2`)).toEqual({ uri: `${path}?id=2` });
  });
});

describe('firstDayWithTimes', () => {
  const working = { openMinutes: 9 * 60, closeMinutes: 18 * 60 };
  const pick = (now: Date, totalMinutes = 30) =>
    firstDayWithTimes({ now, totalMinutes, working, days: 7 });

  it('stays on today while a time is still ahead', () => {
    expect(pick(tzDate(2026, 10, 30, 12, 0))).toEqual(tzDate(2026, 10, 30));
    expect(pick(tzDate(2026, 10, 30, 17, 30))).toEqual(tzDate(2026, 10, 30));
  });

  it('moves to tomorrow once the last start has passed', () => {
    expect(pick(tzDate(2026, 10, 30, 17, 31))).toEqual(tzDate(2026, 11, 1));
    // A long service runs out of time earlier.
    expect(pick(tzDate(2026, 10, 30, 16, 0), 150)).toEqual(tzDate(2026, 11, 1));
  });

  it('stays on today when no day could fit the service', () => {
    expect(pick(tzDate(2026, 10, 30, 12, 0), 600)).toEqual(tzDate(2026, 10, 30));
    expect(pick(tzDate(2026, 10, 30, 12, 0), 0)).toEqual(tzDate(2026, 10, 30));
  });
});
