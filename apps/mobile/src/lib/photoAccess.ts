// Asks for the photo library and, when the answer is no, says what to do about
// it instead of leaving the user with a button that silently does nothing.

import { Linking } from 'react-native';
import { popup } from './popup';
import * as ImagePicker from 'expo-image-picker';
import type { TFunction } from 'i18next';

export async function ensurePhotoAccess(t: TFunction): Promise<boolean> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (permission.granted) return true;

  // iOS asks only once; after a refusal the only way back is the Settings app.
  if (permission.canAskAgain === false) {
    popup.confirm(t('photoAccess.title'), t('photoAccess.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('photoAccess.openSettings'), onPress: () => void Linking.openSettings() },
    ]);
  }
  return false;
}
