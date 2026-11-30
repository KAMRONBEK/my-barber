import { act, renderHook } from '@testing-library/react-native';
import { useWelcomeTimer, WELCOME_DELAY_MS } from '../lib/approval';
import { useAuthStore, type BarberProfile } from '../lib/auth';

const barber: BarberProfile = {
  id: 'b1',
  username: 'davron',
  firstName: 'Davron',
  lastName: 'Usta',
  phone: '+998901234567',
  approval_status: 'approved',
};

describe('barber sign-up wait', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is requested only by sign-up', async () => {
    await useAuthStore.getState().signIn('token', barber, 'barber');
    expect(useAuthStore.getState().welcoming).toBe(false);
    await useAuthStore.getState().signIn('token', barber, 'barber', { welcome: true });
    expect(useAuthStore.getState().welcoming).toBe(true);
  });

  it('ends by itself after three seconds', async () => {
    await useAuthStore.getState().signIn('token', barber, 'barber', { welcome: true });
    renderHook(() => useWelcomeTimer());

    act(() => {
      jest.advanceTimersByTime(WELCOME_DELAY_MS - 1);
    });
    expect(useAuthStore.getState().welcoming).toBe(true);
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(useAuthStore.getState().welcoming).toBe(false);
  });

  it('does not survive signing out', async () => {
    await useAuthStore.getState().signIn('token', barber, 'barber', { welcome: true });
    await useAuthStore.getState().signOut();
    expect(useAuthStore.getState().welcoming).toBe(false);
  });
});
