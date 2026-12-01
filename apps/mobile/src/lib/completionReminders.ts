// A reminder for the barber to say how a visit went. Income only counts for
// visits marked as done, so each agreed booking gets a local notification for
// the moment it should end. Device-scheduled, like the arrival check-in.

import * as Notifications from 'expo-notifications';
import i18n from './i18n';
import { isAgreed } from './bookingActions';
import { serviceMinutes } from './duration';

const id = (bookingId: string) => `complete-${bookingId}`;

export interface ReminderBooking {
  bookingId: string;
  status?: string;
  kind?: string;
  timestamp: string;
  services?: ReadonlyArray<{ durationMinutes?: number | null }>;
}

/** When the visit is expected to be over. */
export function visitEndsAt(b: Pick<ReminderBooking, 'timestamp' | 'services'>): number {
  return new Date(b.timestamp).getTime() + serviceMinutes(b.services) * 60_000;
}

/** Whether an agreed visit is over and still waits for an outcome. */
export function needsOutcome(b: ReminderBooking, now: number = Date.now()): boolean {
  return b.kind !== 'time_block' && isAgreed(b.status) && visitEndsAt(b) <= now;
}

/** Schedules reminders for upcoming agreed visits and drops the rest. */
export async function syncCompletionReminders(
  bookings: ReadonlyArray<ReminderBooking>,
  now: number = Date.now(),
): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const wanted = new Set<string>();

    for (const b of bookings) {
      const at = visitEndsAt(b);
      if (b.kind === 'time_block' || !isAgreed(b.status) || at <= now) continue;
      wanted.add(id(b.bookingId));
      await Notifications.scheduleNotificationAsync({
        identifier: id(b.bookingId),
        content: {
          title: i18n.t('completionReminder.title'),
          body: i18n.t('completionReminder.body'),
          data: { kind: 'booking_complete_reminder', booking_id: b.bookingId },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
    }

    for (const n of scheduled) {
      if (n.identifier.startsWith('complete-') && !wanted.has(n.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
  } catch {
    // No permission or an unsupported device: the calendar still marks the visit.
  }
}

export async function cancelAllCompletionReminders(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      if (n.identifier.startsWith('complete-')) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
  } catch {
    // Nothing to cancel.
  }
}
