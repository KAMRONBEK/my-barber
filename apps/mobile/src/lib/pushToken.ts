// Expo push token registration — the missing link between the backend's
// push-sending machinery (notificationService.ts, which already looks up
// `barber.deviceId` / `client.deviceId` on every booking-lifecycle event)
// and an actual device: without this, those Firestore fields are never
// populated and every push silently no-ops (see sendNotificationThroughExpo's
// `if (!token?.trim()) continue;`).
//
// Registration flow:
//   1. Caller (root layout) has already confirmed notification permission via
//      ensureNotificationPermission() in arrivalNotifications.ts.
//   2. Fetch the Expo push token, scoped to this app's EAS project id.
//   3. PUT it to the role-appropriate device-id endpoint.
// Also listens for token rotation (rare, but Expo can reissue a token) for
// the lifetime of the call site's effect.

import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import {
  registerClientDeviceId,
  registerBarberDeviceId,
  clearClientPushToken,
  clearBarberPushToken,
} from './api';
import type { UserRole } from './auth';
import { pushRegistration } from './pushRegistration';

function getProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any).easConfig?.projectId
  );
}

// pushRegistration remembers the token already sent, so a repeat call (the
// permission effect re-running) does not PUT it again.
// The native token last reported by the listener (see below).
let lastDeviceToken: string | null = null;

/** Fetches this device's Expo push token and registers it with the backend for `role`. No-ops (silently) on simulators, denied permission, or missing EAS config. */
export async function registerPushToken(
  role: UserRole,
  devicePushToken?: Notifications.DevicePushToken,
): Promise<void> {
  try {
    const projectId = getProjectId();
    if (!projectId) return;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
      // Without it the library asks the system for the native token again.
      ...(devicePushToken ? { devicePushToken } : {}),
    });
    if (!token || token === pushRegistration.get()) return;

    if (role === 'barber') {
      await registerBarberDeviceId(token);
    } else {
      await registerClientDeviceId(token);
    }
    pushRegistration.set(token);
  } catch {
    // Simulators/emulators throw here, and a network hiccup shouldn't block
    // app usage — the next successful call (next launch, token rotation)
    // catches up.
  }
}

/**
 * Subscribes to native push token rotation (rare — APNs/FCM can reissue the
 * underlying device token) for as long as the caller's effect is mounted.
 *
 * Every request for the native token also fires this listener, including the
 * one inside `getExpoPushTokenAsync`. Asking for it again from here therefore
 * never ends: the token that arrived is passed on instead, once per value.
 * It is the *native* token, so the Expo token is still derived from it.
 */
export function subscribeToPushTokenRotation(role: UserRole) {
  return Notifications.addPushTokenListener((devicePushToken) => {
    const value = String(devicePushToken.data);
    if (value === lastDeviceToken) return;
    lastDeviceToken = value;
    void registerPushToken(role, devicePushToken);
  });
}

/** Clears the server-side push token for `role` — call on explicit sign-out so a shared/handed-off device stops receiving this account's pushes. Best-effort. */
export async function clearPushToken(role: UserRole): Promise<void> {
  try {
    if (role === 'barber') {
      await clearBarberPushToken();
    } else {
      await clearClientPushToken();
    }
  } catch {
    // Best-effort — sign-out proceeds regardless.
  }
  pushRegistration.forget();
}
