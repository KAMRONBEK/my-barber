/* eslint-env jest */
import {
  bookingService,
  NOTIFICATION_WAIT_MS,
} from '../../services/bookingService';

type Settle = (
  kind: string,
  bookingId: string,
  extra?: Record<string, unknown>
) => Promise<void>;
type Internals = {
  settleLifecycleNotifications: Settle;
  dispatchBookingLifecycleNotifications: jest.Mock;
};

const svc = bookingService as unknown as Internals;

describe('booking notifications are sent before the request answers', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('waits for the notifications to be sent', async () => {
    let sent = false;
    jest
      .spyOn(svc as never, 'dispatchBookingLifecycleNotifications' as never)
      .mockImplementation((async () => {
        await Promise.resolve();
        sent = true;
      }) as never);
    await svc.settleLifecycleNotifications('booking_created', 'b1');
    expect(sent).toBe(true);
  });

  it('passes the kind, the booking and the extras on', async () => {
    const dispatch = jest
      .spyOn(svc as never, 'dispatchBookingLifecycleNotifications' as never)
      .mockResolvedValue(undefined as never);
    await svc.settleLifecycleNotifications('booking_cancelled', 'b2', {
      cancelled_by: 'client',
    });
    expect(dispatch).toHaveBeenCalledWith('booking_cancelled', 'b2', {
      cancelled_by: 'client',
    });
  });

  it('does not hold the booking up when Expo is slow', async () => {
    jest.useFakeTimers();
    jest
      .spyOn(svc as never, 'dispatchBookingLifecycleNotifications' as never)
      .mockImplementation((() => new Promise(() => {})) as never);
    let done = false;
    void svc.settleLifecycleNotifications('booking_created', 'b3').then(() => {
      done = true;
    });
    await jest.advanceTimersByTimeAsync(NOTIFICATION_WAIT_MS - 1);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(2);
    expect(done).toBe(true);
  });

  it('never fails the booking when sending throws', async () => {
    jest
      .spyOn(svc as never, 'dispatchBookingLifecycleNotifications' as never)
      .mockRejectedValue(new Error('expo down') as never);
    await expect(
      svc.settleLifecycleNotifications('booking_created', 'b4')
    ).resolves.toBeUndefined();
  });
});
