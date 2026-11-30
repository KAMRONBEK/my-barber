// Whether the screen on top has somewhere to return to. `router.canGoBack()`
// read during render goes stale: a screen redrawing under another one (a new
// role or language) would keep the arrow after it is back on top.

import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export function useCanGoBack(): boolean {
  const router = useRouter();
  const [canGoBack, setCanGoBack] = useState(() => router.canGoBack());
  useFocusEffect(useCallback(() => setCanGoBack(router.canGoBack()), [router]));
  return canGoBack;
}
