// Thin wrapper over expo-haptics. Haptics are a nice-to-have — never let a
// misbehaving native module (or the web platform, which has none of this)
// crash or block the interaction they're attached to.

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Tab switches, segmented controls — iOS's "selection changed" tick. */
export function hapticSelection(): void {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
}

/** Toggles like favoriting/liking — a light tap confirming the action landed. */
export function hapticToggle(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A deliberate button press — lighter than a toggle, so it never feels like a buzz. */
export function hapticPress(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** The thing the person asked for happened: a booking made, a request accepted. */
export function hapticSuccess(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** It did not work: a taken slot, no connection, a refused change. */
export function hapticError(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}

/** Something that cannot be undone is about to happen or just did. */
export function hapticWarning(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
