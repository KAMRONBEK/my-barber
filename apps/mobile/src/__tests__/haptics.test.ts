import * as Haptics from 'expo-haptics';
import { hapticError, hapticPress, hapticSuccess, hapticWarning } from '../lib/haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));

describe('result haptics', () => {
  beforeEach(() => jest.clearAllMocks());

  it('answers a press with a light tap', () => {
    hapticPress();
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });

  it.each([
    ['success', hapticSuccess],
    ['error', hapticError],
    ['warning', hapticWarning],
  ])('plays the %s pattern', (type, play) => {
    play();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(type);
  });

  it('never throws when the native module refuses', () => {
    (Haptics.notificationAsync as jest.Mock).mockRejectedValueOnce(new Error('no motor'));
    expect(() => hapticSuccess()).not.toThrow();
  });
});
