import { needsOutcome, visitEndsAt } from '../lib/completionReminders';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));

const start = '2026-12-01T10:00:00.000Z';
const HOUR = 60 * 60_000;

describe('completion reminders', () => {
  it('ends a visit after the sum of its services', () => {
    const end = visitEndsAt({
      timestamp: start,
      services: [{ durationMinutes: 45 }, { durationMinutes: 30 }],
    });
    expect(end).toBe(new Date(start).getTime() + 75 * 60_000);
  });

  it('asks for an outcome only once an agreed visit is over', () => {
    const b = { bookingId: 'a', status: 'confirmed', timestamp: start, services: [{ durationMinutes: 60 }] };
    const startMs = new Date(start).getTime();
    expect(needsOutcome(b, startMs + HOUR - 1)).toBe(false);
    expect(needsOutcome(b, startMs + HOUR)).toBe(true);
  });

  it('never asks for the outcome of the barber\'s own blocked time', () => {
    const late = new Date(start).getTime() + 5 * HOUR;
    expect(
      needsOutcome({ bookingId: 'b', status: 'confirmed', kind: 'time_block', timestamp: start }, late),
    ).toBe(false);
  });

  it('does not ask for a request, a cancelled or a finished visit', () => {
    const late = new Date(start).getTime() + 5 * HOUR;
    for (const status of ['pending_confirmation', 'cancelled', 'declined', 'completed', 'no_show']) {
      expect(needsOutcome({ bookingId: 'a', status, timestamp: start }, late)).toBe(false);
    }
  });
});
