// Shared behaviour of the sign-up screens' fields: errors, moving to the next
// field, and bringing the first wrong field into view.

import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent, ScrollView, TextInput } from 'react-native';
import { useSignupDraftStore } from './signupDraft';
import type { SignupErrors, SignupField } from './signupForm';

/** Space left above a field scrolled into view. */
const HEADROOM = 16;

export function useSignupFields(order: SignupField[]) {
  const values = useSignupDraftStore((s) => s.values);
  const setValue = useSignupDraftStore((s) => s.setValue);
  const [errors, setErrors] = useState<SignupErrors>({});
  const scrollRef = useRef<ScrollView>(null);
  const inputs = useRef<Partial<Record<SignupField, TextInput | null>>>({});
  const offsets = useRef<Partial<Record<SignupField, number>>>({});

  const focus = useCallback((name: SignupField) => inputs.current[name]?.focus(), []);

  const showErrors = useCallback(
    (found: SignupErrors) => {
      setErrors(found);
      const first = order.find((name) => found[name]);
      if (!first) return;
      scrollRef.current?.scrollTo({
        y: Math.max(0, (offsets.current[first] ?? 0) - HEADROOM),
        animated: true,
      });
      focus(first);
    },
    [order, focus],
  );

  const clearError = useCallback(
    (name: SignupField) =>
      setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current)),
    [],
  );

  /** Ref, position and text handlers for one field. */
  function bind(name: SignupField, mask?: (text: string) => string) {
    return {
      value: values[name],
      errorKey: errors[name],
      inputRef: (node: TextInput | null) => {
        inputs.current[name] = node;
      },
      onLayout: (event: LayoutChangeEvent) => {
        offsets.current[name] = event.nativeEvent.layout.y;
      },
      onChangeText: (text: string) => {
        setValue(name, mask ? mask(text) : text);
        clearError(name);
      },
    };
  }

  // The message above the button goes once every marked field has been edited.
  const invalid = Object.values(errors).some(Boolean);

  return { values, errors, invalid, scrollRef, bind, focus, showErrors, clearError };
}
