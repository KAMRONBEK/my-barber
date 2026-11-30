// What has been typed across the sign-up screens, and the request they add up
// to. Kept in memory only; the password never enters this store.

import { create } from 'zustand';
import type { PickedLocation } from './locationPicker';
import {
  EMPTY_SIGNUP_VALUES,
  type SignupDetails,
  type SignupErrors,
  type SignupField,
  type SignupValues,
} from './signupForm';

interface SignupDraftState {
  values: SignupValues;
  /** The barber's shop on the map */
  point: PickedLocation | null;
  draft: SignupDetails | null;
  /** Field errors the server returned, for the first screen to show. */
  rejected: SignupErrors | null;
  setValue: (field: SignupField, value: string) => void;
  /** Stores the point and its address. */
  setPoint: (point: PickedLocation) => void;
  setDraft: (draft: SignupDetails) => void;
  reject: (errors: SignupErrors) => void;
  clearRejected: () => void;
  reset: () => void;
}

const EMPTY = {
  values: EMPTY_SIGNUP_VALUES,
  point: null,
  draft: null,
  rejected: null,
};

export const useSignupDraftStore = create<SignupDraftState>((set) => ({
  ...EMPTY,
  setValue: (field, value) => set((state) => ({ values: { ...state.values, [field]: value } })),
  setPoint: (point) =>
    set((state) => ({ point, values: { ...state.values, address: point.address } })),
  setDraft: (draft) => set({ draft, rejected: null }),
  reject: (rejected) => set({ rejected }),
  clearRejected: () => set({ rejected: null }),
  reset: () => set(EMPTY),
}));
