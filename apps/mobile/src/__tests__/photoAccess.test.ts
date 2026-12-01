import { Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ensurePhotoAccess } from '../lib/photoAccess';
import { popup } from '../lib/popup';

jest.mock('../lib/popup', () => ({ popup: { confirm: jest.fn() } }));

jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: jest.fn() }));

const ask = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const t = ((key: string) => key) as never;

describe('ensurePhotoAccess', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lets a granted user through without a dialog', async () => {
    ask.mockResolvedValue({ granted: true, canAskAgain: true });
    const alert = popup.confirm as jest.Mock;
    await expect(ensurePhotoAccess(t)).resolves.toBe(true);
    expect(alert).not.toHaveBeenCalled();
  });

  it('points a user who refused for good to the Settings app', async () => {
    ask.mockResolvedValue({ granted: false, canAskAgain: false });
    const alert = popup.confirm as jest.Mock;
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await expect(ensurePhotoAccess(t)).resolves.toBe(false);
    const buttons = alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === 'photoAccess.openSettings')?.onPress?.();
    expect(open).toHaveBeenCalled();
  });

  it('stays quiet when the system will ask again next time', async () => {
    ask.mockResolvedValue({ granted: false, canAskAgain: true });
    const alert = popup.confirm as jest.Mock;
    await expect(ensurePhotoAccess(t)).resolves.toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });
});
