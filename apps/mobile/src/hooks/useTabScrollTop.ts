// A tab's main list jumps back to the top when its tab is pressed again.
// The tab bars already announce every press; this listens for the one on the
// tab that is open. Works for a ScrollView and for a FlatList.

import { useRef, type RefObject } from 'react';
import type { ScrollView } from 'react-native';
import { useScrollToTop } from '@react-navigation/native';

export function useTabScrollTop<T = ScrollView>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  // `useScrollToTop` accepts anything that can scroll to the top; both lists can.
  useScrollToTop(ref as unknown as RefObject<ScrollView>);
  return ref;
}
