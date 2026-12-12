import { endsSession } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { pushRegistration } from '../lib/pushRegistration';

const failure = (status: number, url: string, error?: string) =>
  ({ response: { status, data: error ? { ok: false, error } : undefined }, config: { url } }) as never;

describe('when the app signs the user out', () => {
  it('signs out when the token is refused', () => {
    expect(endsSession(failure(401, '/client/bookings'))).toBe(true);
  });

  it('keeps the session when a password or code in the request is wrong', () => {
    expect(endsSession(failure(401, '/auth/delete-account', 'Invalid credentials'))).toBe(false);
    expect(endsSession(failure(401, '/auth/otp/verify', 'Invalid code'))).toBe(false);
  });

  it('signs out when an /auth call refuses the token itself', () => {
    expect(endsSession(failure(401, '/auth/delete-account', 'Token expired'))).toBe(true);
    expect(endsSession(failure(401, '/auth/delete-account', 'Invalid token'))).toBe(true);
  });

  it('signs out when the account behind the token is gone', () => {
    expect(endsSession(failure(404, '/client/getMe'))).toBe(true);
    expect(endsSession(failure(404, '/barber/getMe'))).toBe(true);
    expect(endsSession(failure(404, '/client/locale'))).toBe(true);
  });

  it('keeps the session for an ordinary missing thing or a server error', () => {
    expect(endsSession(failure(404, '/client/bookings/abc'))).toBe(false);
    expect(endsSession(failure(500, '/client/getMe'))).toBe(false);
    expect(endsSession({} as never)).toBe(false);
  });
});

describe('after a session ends', () => {
  it('forgets the token it sent, so the next account registers it again', async () => {
    pushRegistration.set('ExponentPushToken[x]');
    await useAuthStore.getState().clearSession();
    expect(pushRegistration.get()).toBeNull();
  });
});
