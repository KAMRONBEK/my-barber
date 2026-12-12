import { canClientReschedule, waitsForNewTime, type ClientBooking } from '../lib/bookings';
import { tzDate } from '../lib/tashkent';

const NOW = tzDate(2026, 11, 2, 12, 0).getTime();
const inHours = (h: number) => new Date(NOW + h * 3_600_000).toISOString();
const booking = (over: Partial<ClientBooking> = {}): ClientBooking => ({
  id: 'b1',
  timestamp: inHours(24),
  status: 'confirmed',
  barber_id: 'bar',
  ...over,
});

describe('canClientReschedule', () => {
  it('offers the move for a confirmed booking a day ahead', () => {
    expect(canClientReschedule(booking(), NOW)).toBe(true);
  });

  it('offers it for a request nobody answered yet and for a moved-by-barber booking', () => {
    expect(canClientReschedule(booking({ status: 'pending_confirmation' }), NOW)).toBe(true);
    expect(canClientReschedule(booking({ status: 'rescheduled' }), NOW)).toBe(true);
  });

  it('stops 3 hours before the start', () => {
    expect(canClientReschedule(booking({ timestamp: inHours(3) }), NOW)).toBe(true);
    expect(canClientReschedule(booking({ timestamp: inHours(2.9) }), NOW)).toBe(false);
  });

  it('allows one move only', () => {
    expect(canClientReschedule(booking({ client_reschedule_count: 1 }), NOW)).toBe(false);
    expect(canClientReschedule(booking({ client_reschedule_count: 0 }), NOW)).toBe(true);
  });

  it('never for a finished, cancelled or declined booking', () => {
    for (const status of ['completed', 'cancelled', 'declined', 'no_show']) {
      expect(canClientReschedule(booking({ status }), NOW)).toBe(false);
    }
  });
});

describe('waitsForNewTime', () => {
  it('is true for a moved booking the barber has not answered', () => {
    expect(waitsForNewTime(booking({ status: 'pending_confirmation', previous_timestamp: inHours(30) }))).toBe(true);
  });

  it('is false for an ordinary new request and for a confirmed one', () => {
    expect(waitsForNewTime(booking({ status: 'pending_confirmation' }))).toBe(false);
    expect(waitsForNewTime(booking({ previous_timestamp: inHours(30) }))).toBe(false);
  });
});
