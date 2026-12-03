// Scrolls the focused field out from behind the keyboard. A field asks for it
// through `RevealFocusedContext` (see `Input`); the keyboard opening asks too.

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { Keyboard, TextInput, type ScrollView } from 'react-native';
import { revealDistance } from '../lib/revealContext';

/** Space kept between the field and the keyboard or the button below it. */
const MARGIN = 24;
/** Long enough for the keyboard to arrive before the field is measured. */
const KEYBOARD_MS = 340;

export function useRevealFocused(scroll: RefObject<ScrollView | null>) {
  const offset = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reveal = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        const field = TextInput.State.currentlyFocusedInput();
        const view = scroll.current;
        if (!field || !view) return;
        view.getNativeScrollRef()?.measureInWindow((_x, top, _w, height) => {
          field.measureInWindow((_fx, fieldTop, _fw, fieldHeight) => {
            const by = revealDistance({ top: fieldTop, height: fieldHeight }, { top, height }, MARGIN);
            if (by > 0) view.scrollTo({ y: offset.current + by, animated: true });
          });
        });
      },
      Keyboard.isVisible() ? 60 : KEYBOARD_MS,
    );
  }, [scroll]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', reveal);
    return () => {
      shown.remove();
      clearTimeout(timer.current);
    };
  }, [reveal]);

  /** Pass to the ScrollView's `onScroll` (with `scrollEventThrottle`). */
  const onScroll = useCallback((event: { nativeEvent: { contentOffset: { y: number } } }) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { reveal, onScroll };
}
