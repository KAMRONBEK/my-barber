// Leaving a form with edits that were not saved asks first. One guard covers the
// iOS edge swipe, the Android back gesture and button, and the arrow in the
// header, because all of them remove the screen.
//
// It uses `usePreventRemove`, not a bare `beforeRemove` listener: only this hook
// tells the native stack to hold the iOS swipe. With a bare listener the screen
// is already gone when the question appears.
//
// After a successful save, call the returned function right before going back so
// the guard lets that one pass without asking.

import { useCallback, useRef } from 'react';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { popup } from '../lib/popup';

export function useDiscardGuard(dirty: boolean): () => void {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const allowed = useRef(false);

  usePreventRemove(dirty, ({ data }) => {
    if (allowed.current) {
      navigation.dispatch(data.action);
      return;
    }
    popup.confirm(t('unsaved.title'), t('unsaved.body'), [
      { text: t('unsaved.keepEditing'), style: 'cancel' },
      {
        text: t('unsaved.discard'),
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  return useCallback(() => {
    allowed.current = true;
  }, []);
}
