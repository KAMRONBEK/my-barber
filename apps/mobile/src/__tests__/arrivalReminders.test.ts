import * as Notifications from 'expo-notifications';
import { cancelArrivalCheckinsExcept } from '../lib/arrivalNotifications';
import { useAuthStore } from '../lib/auth';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  dismissNotificationAsync: jest.fn(async () => {}),
}));

const scheduled = Notifications.getAllScheduledNotificationsAsync as jest.Mock;
const presented = Notifications.getPresentedNotificationsAsync as jest.Mock;
const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const dismiss = Notifications.dismissNotificationAsync as jest.Mock;

const WAITING = [
  { identifier: 'arrival-live' },
  { identifier: 'arrival-gone' },
  { identifier: 'completion-other' },
];
const SHOWN = [
  { request: { identifier: 'arrival-old' } },
  { request: { identifier: 'arrival-live' } },
  { request: { identifier: 'a-push-from-the-server' } },
];

describe('arrival reminders that are no longer needed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    scheduled.mockResolvedValue(WAITING);
    presented.mockResolvedValue(SHOWN);
  });

  it('removes those of bookings no longer active, waiting and shown', async () => {
    await cancelArrivalCheckinsExcept(new Set(['live']));
    expect(cancel.mock.calls).toEqual([['arrival-gone']]);
    expect(dismiss.mock.calls).toEqual([['arrival-old']]);
  });

  it('leaves other notifications alone', async () => {
    await cancelArrivalCheckinsExcept();
    expect(cancel.mock.calls).toEqual([['arrival-live'], ['arrival-gone']]);
    expect(dismiss.mock.calls).toEqual([['arrival-old'], ['arrival-live']]);
  });

  it('does not fail where notifications are not available', async () => {
    scheduled.mockRejectedValue(new Error('unavailable'));
    presented.mockRejectedValue(new Error('unavailable'));
    await expect(cancelArrivalCheckinsExcept()).resolves.toBeUndefined();
  });

  it('removes every reminder when the user signs out', async () => {
    await useAuthStore.getState().signOut();
    expect(cancel).toHaveBeenCalledWith('arrival-live');
    expect(cancel).toHaveBeenCalledWith('arrival-gone');
  });

  it('removes every reminder when the session expires', async () => {
    await useAuthStore.getState().clearSession();
    expect(cancel).toHaveBeenCalledWith('arrival-gone');
  });
});
