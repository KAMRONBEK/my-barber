// The app's own replacement for the system alert. A question with buttons opens
// a card in the middle of the screen; a message that asks nothing slides in at
// the top and leaves by itself. Both are drawn by `PopupHost`.

import { create } from 'zustand';
import { hapticError, hapticWarning } from './haptics';

export interface PopupButton {
  text: string;
  /** `destructive` is drawn in red, `cancel` quietly; the rest is the main answer. */
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface PopupCard {
  id: number;
  title: string;
  message?: string;
  buttons: PopupButton[];
}

export type BannerKind = 'error' | 'info';

export interface PopupBanner {
  id: number;
  kind: BannerKind;
  title: string;
  message?: string;
}

interface PopupState {
  card: PopupCard | null;
  banner: PopupBanner | null;
  closeCard: () => void;
  closeBanner: (id?: number) => void;
}

let nextId = 1;

export const usePopupStore = create<PopupState>((set, get) => ({
  card: null,
  banner: null,
  closeCard: () => set({ card: null }),
  closeBanner: (id) => {
    if (id === undefined || get().banner?.id === id) set({ banner: null });
  },
}));

export const popup = {
  /** A question: the person has to answer it, so it blocks the screen. */
  confirm(title: string, message: string | undefined, buttons: PopupButton[]): void {
    const list = buttons.length > 0 ? buttons : [{ text: 'OK' }];
    if (list.some((b) => b.style === 'destructive')) hapticWarning();
    usePopupStore.setState({ card: { id: nextId++, title, message, buttons: list } });
  },

  /** Something went wrong and there is nothing to choose. */
  error(title: string, message?: string): void {
    hapticError();
    usePopupStore.setState({ banner: { id: nextId++, kind: 'error', title, message } });
  },

  /** Something worth knowing that asks for nothing. */
  notice(title: string, message?: string): void {
    usePopupStore.setState({ banner: { id: nextId++, kind: 'info', title, message } });
  },
};
