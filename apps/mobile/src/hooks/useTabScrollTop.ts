// A tab's main list jumps back to the top when its tab is pressed again.
// The tab bars already announce every press; this listens for the one on the
// tab that is open.

import { useRef } from 'react';
import type { ScrollView } from 'react-native';
import { useScrollToTop } from '@react-navigation/native';

export function useTabScrollTop(): React.RefObject<ScrollView | null> {
  const ref = useRef<ScrollView>(null);
  useScrollToTop(ref);
  return ref;
}
