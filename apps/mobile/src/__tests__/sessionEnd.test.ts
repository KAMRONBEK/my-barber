import { endsSession } from '../lib/api';

const failure = (status: number, url: string) =>
  ({ response: { status }, config: { url } }) as never;

describe('when the app signs the user out', () => {
  it('signs out when the token is refused', () => {
    expect(endsSession(failure(401, '/client/bookings'))).toBe(true);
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
