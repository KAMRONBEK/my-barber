import * as Notifications from 'expo-notifications';
import { registerClientDeviceId } from '../lib/api';
import { registerPushToken, subscribeToPushTokenRotation } from '../lib/pushToken';

// Behaves like the library: asking for the native token notifies listeners.
jest.mock('expo-notifications', () => {
  const listeners: ((token: { type: string; data: string }) => void)[] = [];
  const device = { type: 'ios', data: 'native-1' };
  return {
    device,
    getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
    getExpoPushTokenAsync: jest.fn(async (options: { devicePushToken?: { data: string } }) => {
      if (!options.devicePushToken) {
        await Promise.resolve();
        listeners.forEach((listener) => listener({ ...device }));
      }
      return { data: `Expo[${options.devicePushToken?.data ?? device.data}]` };
    }),
    addPushTokenListener: jest.fn((listener) => {
      listeners.push(listener);
      return { remove: () => listeners.splice(listeners.indexOf(listener), 1) };
    }),
  };
});
jest.mock('expo-constants', () => ({
  expoConfig: { extra: { eas: { projectId: 'project' } } },
}));
jest.mock('../lib/api', () => ({
  registerClientDeviceId: jest.fn(async () => {}),
  registerBarberDeviceId: jest.fn(async () => {}),
  clearClientPushToken: jest.fn(async () => {}),
  clearBarberPushToken: jest.fn(async () => {}),
}));

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const asked = Notifications.getExpoPushTokenAsync as jest.Mock;
const device = (Notifications as unknown as { device: { data: string } }).device;

describe('push token registration', () => {
  it('stops after one round, and still follows a new token', async () => {
    const subscription = subscribeToPushTokenRotation('client');
    await registerPushToken('client');
    await settle();
    // The direct request, and one for the token the listener was handed.
    expect(asked).toHaveBeenCalledTimes(2);

    device.data = 'native-2';
    await registerPushToken('client');
    await settle();
    expect(asked).toHaveBeenCalledTimes(4);
    expect(registerClientDeviceId).toHaveBeenLastCalledWith('Expo[native-2]');
    subscription.remove();
  });
});
