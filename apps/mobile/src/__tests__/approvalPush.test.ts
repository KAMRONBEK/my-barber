import { onApprovalPush, isApprovalPush } from '../lib/approval';
import { useAuthStore, type BarberProfile } from '../lib/auth';
import { getBarberMe } from '../lib/api';

jest.mock('../lib/api', () => ({ getBarberMe: jest.fn() }));

const pending: BarberProfile = {
  id: 'b1',
  username: 'davron',
  firstName: 'Davron',
  lastName: 'Usta',
  phone: '+998901234567',
  approval_status: 'pending',
};
const approved: BarberProfile = { ...pending, approval_status: 'approved' };
const approvalPush = { notification_type: 'barber_approval', approval_status: 'approved' };

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('push about the account decision', () => {
  beforeEach(async () => {
    await useAuthStore.getState().signOut();
    (getBarberMe as jest.Mock).mockReset();
    (getBarberMe as jest.Mock).mockResolvedValue({ barber: approved });
  });

  it('is recognised by its type only', () => {
    expect(isApprovalPush(approvalPush)).toBe(true);
    expect(isApprovalPush({ notification_type: 'booking_request', booking_id: 'x' })).toBe(false);
    expect(isApprovalPush(null)).toBe(false);
    expect(isApprovalPush('barber_approval')).toBe(false);
  });

  it('reads the profile at once, so the waiting screen opens the app', async () => {
    await useAuthStore.getState().signIn('token', pending, 'barber');

    onApprovalPush(approvalPush);
    await settle();

    expect(getBarberMe).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().barber?.approval_status).toBe('approved');
  });

  it('leaves other pushes alone', async () => {
    await useAuthStore.getState().signIn('token', pending, 'barber');

    onApprovalPush({ notification_type: 'booking_request', booking_id: 'x' });
    onApprovalPush(undefined);
    await settle();

    expect(getBarberMe).not.toHaveBeenCalled();
  });

  it('does nothing for a client or when nobody is signed in', async () => {
    onApprovalPush(approvalPush);
    await useAuthStore.getState().signIn('token', pending, 'client');
    onApprovalPush(approvalPush);
    await settle();

    expect(getBarberMe).not.toHaveBeenCalled();
  });

  it('keeps the old state when the read fails', async () => {
    (getBarberMe as jest.Mock).mockRejectedValue(new Error('offline'));
    await useAuthStore.getState().signIn('token', pending, 'barber');

    onApprovalPush(approvalPush);
    await settle();

    expect(useAuthStore.getState().barber?.approval_status).toBe('pending');
  });
});
