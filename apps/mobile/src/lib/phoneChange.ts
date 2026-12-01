// Hand-off between the code screen and the profile editor that opened it: a
// new phone number only goes to the API together with the token that proves
// the code was typed for that number.

import { create } from 'zustand';

export interface VerifiedPhone {
  /** +998… */
  phone: string;
  token: string;
}

interface PhoneChangeState {
  verified: VerifiedPhone | null;
  setVerified: (verified: VerifiedPhone) => void;
  clear: () => void;
}

export const usePhoneChangeStore = create<PhoneChangeState>((set) => ({
  verified: null,
  setVerified: (verified) => set({ verified }),
  clear: () => set({ verified: null }),
}));
