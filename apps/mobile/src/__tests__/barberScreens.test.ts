import {
  buildBarberUpdate,
  conflictDates,
  hasIncompleteService,
  removedServiceIds,
  saveErrorKey,
  settingsValuesFrom,
  toggleDayOff,
} from '../lib/barberSettings';
import { timeAgo } from '../lib/format';
import { isSameMonth, timelineHours } from '../lib/timeline';
import i18n from '../lib/i18n';
import type { ApiService } from '../lib/api';
import type { BarberProfile } from '../lib/auth';
import { tzDate } from '../lib/tashkent';

const barber: BarberProfile = {
  id: 'b1',
  username: 'davron',
  firstName: 'Davron',
  lastName: 'Usta',
  phone: '+998901234567',
  location: { address: 'Chilonzor 5', coords: { latitude: 41.3, longitude: 69.2 } },
  workingHours: '9:00 - 18:00',
};
const saved = settingsValuesFrom(barber);

describe('barber settings', () => {
  it('fills the form from the stored profile', () => {
    expect(saved).toEqual({
      firstName: 'Davron',
      lastName: 'Usta',
      phone: '901234567',
      address: 'Chilonzor 5',
      opensAt: '09:00',
      closesAt: '18:00',
      daysOff: [],
    });
  });

  it('sends only the names when nothing else changed', () => {
    expect(buildBarberUpdate(saved, barber, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta' },
    });
  });

  it('leaves free-text hours and an unknown phone format untouched', () => {
    const legacy = { ...barber, phone: '12345', workingHours: 'har kuni' };
    const values = settingsValuesFrom(legacy);
    expect(values).toMatchObject({ phone: '', opensAt: '', closesAt: '' });
    expect(buildBarberUpdate(values, legacy, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta' },
    });
  });

  it('sends a changed phone and hours', () => {
    const result = buildBarberUpdate(
      { ...saved, phone: '935550000', closesAt: '20:00' },
      barber,
      null,
    );
    expect(result).toMatchObject({
      ok: true,
      body: { phone: '+998935550000', workingHours: '09:00 - 20:00' },
    });
  });

  it('keeps the map point for a typed address correction', () => {
    const result = buildBarberUpdate({ ...saved, address: 'Chilonzor 6' }, barber, null);
    expect(result).toMatchObject({
      body: { location: { address: 'Chilonzor 6', coords: { latitude: 41.3, longitude: 69.2 } } },
    });
  });

  it('moves the point when a new one was picked', () => {
    const point = { address: 'Sergeli 3', latitude: 41.2, longitude: 69.1 };
    const result = buildBarberUpdate({ ...saved, address: 'Sergeli 3' }, barber, point);
    expect(result).toMatchObject({
      body: { location: { address: 'Sergeli 3', coords: { latitude: 41.2, longitude: 69.1 } } },
    });
  });

  it('sends a plain address when there is no point', () => {
    const plain = { ...barber, location: 'Yakkasaroy 7' };
    const result = buildBarberUpdate(
      { ...settingsValuesFrom(plain), address: 'Yakkasaroy 8' },
      plain,
      null,
    );
    expect(result).toMatchObject({ body: { location: 'Yakkasaroy 8' } });
  });

  it('reports what cannot be saved', () => {
    const result = buildBarberUpdate(
      { ...saved, firstName: ' ', phone: '90', address: '', closesAt: '08:00' },
      barber,
      null,
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        firstName: 'signup.errors.required',
        phone: 'signup.errors.phone',
        address: 'signup.errors.required',
        closesAt: 'signup.errors.time',
      },
    });
  });
});

describe('service editor', () => {
  const service = (id: string, extra: Partial<ApiService> = {}): ApiService => ({
    id,
    barberId: 'b1',
    name: 'Cut',
    price: 1000,
    durationMinutes: 30,
    ...extra,
  });

  it('finds the services the barber removed', () => {
    expect(
      removedServiceIds([service('a'), service('b')], [service('b'), service('temp-1')]),
    ).toEqual(['a']);
    expect(removedServiceIds([], [service('temp-1')])).toEqual([]);
  });

  it('requires a name and a duration', () => {
    expect(hasIncompleteService([service('a')])).toBe(false);
    expect(hasIncompleteService([service('a', { name: '  ' })])).toBe(true);
    expect(hasIncompleteService([service('a', { durationMinutes: 0 })])).toBe(true);
  });

  it('tells a lost connection from a refused save', () => {
    expect(saveErrorKey(new Error('Network Error'))).toBe('common.networkError');
    expect(saveErrorKey({ response: { status: 400 } })).toBe('common.saveFailed');
  });
});

describe('day view hours', () => {
  it('covers 09:00 to 20:00 and any booking outside it', () => {
    expect(timelineHours([])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    const hours = timelineHours([7, 22]);
    expect(hours[0]).toBe(7);
    expect(hours[hours.length - 1]).toBe(22);
  });
});

describe('bookings of a month', () => {
  it('includes the whole last day', () => {
    const month = tzDate(2026, 10, 1);
    expect(isSameMonth(tzDate(2026, 10, 30, 21), month)).toBe(true);
    expect(isSameMonth(tzDate(2026, 11, 1, 0), month)).toBe(false);
    expect(isSameMonth(tzDate(2025, 10, 15), month)).toBe(false);
  });
});

describe('relative time', () => {
  const now = Date.UTC(2026, 10, 30, 12);
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  afterAll(async () => {
    await i18n.changeLanguage('uz');
  });

  it('follows the app language', async () => {
    await i18n.changeLanguage('uz');
    expect(timeAgo(ago(0), now)).toBe('Hozirgina');
    expect(timeAgo(ago(5), now)).toBe('5 daq. oldin');
    expect(timeAgo(ago(60 * 24 * 2), now)).toBe('2 kun oldin');
    await i18n.changeLanguage('ru');
    expect(timeAgo(ago(120), now)).toBe('2 ч назад');
  });
});

describe('days off in the settings', () => {
  it('sends the weekdays only when they changed, in order', () => {
    expect(buildBarberUpdate(saved, barber, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta' },
    });
    expect(buildBarberUpdate({ ...saved, daysOff: [0, 6] }, barber, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta', daysOff: [0, 6] },
    });
    // A day taken back off the list is a change too.
    const withOff = { ...barber, daysOff: [0, 6] };
    expect(buildBarberUpdate({ ...settingsValuesFrom(withOff), daysOff: [0] }, withOff, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta', daysOff: [0] },
    });
    expect(buildBarberUpdate(settingsValuesFrom(withOff), withOff, null)).toEqual({
      ok: true,
      body: { firstName: 'Davron', lastName: 'Usta' },
    });
  });

  it('turns a day off and on, and never takes all seven', () => {
    expect(toggleDayOff([], 0)).toEqual([0]);
    expect(toggleDayOff([0, 6], 0)).toEqual([6]);
    const six = [0, 1, 2, 3, 4, 5];
    expect(toggleDayOff(six, 6)).toEqual(six);
  });

  it('shows which visits stand in the way', () => {
    const at = (h: number) => tzDate(2026, 11, 6, h, 30).toISOString();
    expect(conflictDates([{ timestamp: at(11) }, { timestamp: at(15) }])).toBe('06.12 11:30, 06.12 15:30');
    expect(conflictDates([1, 2, 3, 4, 5, 6].map((h) => ({ timestamp: at(h) })), 2)).toBe('06.12 01:30, 06.12 02:30 +4');
  });
});
