import React from 'react';
import { act, fireEvent } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import { popup, usePopupStore } from '../lib/popup';
import { BANNER_MS, PopupHost } from '../organisms/PopupHost';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const anim = { duration: () => undefined };
  return {
    __esModule: true,
    default: { View },
    FadeIn: anim,
    FadeInUp: anim,
    FadeOut: anim,
    FadeOutUp: anim,
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, right: 0, bottom: 34, left: 0 }),
}));

jest.mock('../lib/haptics', () => ({
  hapticError: jest.fn(),
  hapticWarning: jest.fn(),
  hapticPress: jest.fn(),
}));

import { hapticError, hapticWarning } from '../lib/haptics';

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  usePopupStore.setState({ card: null, banner: null });
});
afterEach(() => jest.useRealTimers());

describe('question card', () => {
  it('shows the question with its answers and runs the one that was pressed', () => {
    const remove = jest.fn();
    const { getByText, queryByTestId } = renderWithProviders(<PopupHost />);
    act(() => {
      popup.confirm('Отменить запись?', 'Барбер получит уведомление.', [
        { text: 'Оставить', style: 'cancel' },
        { text: 'Отменить запись', style: 'destructive', onPress: remove },
      ]);
    });
    expect(getByText('Отменить запись?')).toBeTruthy();
    expect(getByText('Барбер получит уведомление.')).toBeTruthy();
    fireEvent.press(getByText('Отменить запись'));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(queryByTestId('popup-card')).toBeNull();
  });

  it('puts long answers under each other so neither is cut off, short ones side by side', () => {
    const { getByTestId } = renderWithProviders(<PopupHost />);
    const direction = () =>
      [getByTestId('popup-buttons').props.style].flat().find((x) => x?.flexDirection)?.flexDirection;
    act(() => {
      popup.confirm('Отменить?', undefined, [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Отменить запись', style: 'destructive' },
      ]);
    });
    expect(direction()).toBe('column');
    act(() => {
      popup.confirm('Выйти?', undefined, [
        { text: 'Продолжить', style: 'cancel' },
        { text: 'Выйти', style: 'destructive' },
      ]);
    });
    expect(direction()).toBe('row');
  });

  it('closes without running anything when the quiet answer is pressed', () => {
    const remove = jest.fn();
    const { getByText, queryByTestId } = renderWithProviders(<PopupHost />);
    act(() => {
      popup.confirm('Выйти?', undefined, [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Выйти', style: 'destructive', onPress: remove },
      ]);
    });
    fireEvent.press(getByText('Отмена'));
    expect(remove).not.toHaveBeenCalled();
    expect(queryByTestId('popup-card')).toBeNull();
  });

  it('warns the hand only when something cannot be undone', () => {
    act(() => popup.confirm('Закончить?', undefined, [{ text: 'Да' }]));
    expect(hapticWarning).not.toHaveBeenCalled();
    act(() => popup.confirm('Удалить?', undefined, [{ text: 'Удалить', style: 'destructive' }]));
    expect(hapticWarning).toHaveBeenCalledTimes(1);
  });

  it('still has a way out when no buttons were given', () => {
    const { getByText } = renderWithProviders(<PopupHost />);
    act(() => popup.confirm('Готово', undefined, []));
    expect(getByText('OK')).toBeTruthy();
  });
});

describe('banner', () => {
  it('shows an error and goes away by itself', () => {
    const { getByText, queryByTestId } = renderWithProviders(<PopupHost />);
    act(() => popup.error('Слот уже занят', 'Выберите другое время.'));
    expect(getByText('Слот уже занят')).toBeTruthy();
    expect(hapticError).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(BANNER_MS + 10));
    expect(queryByTestId('popup-banner')).toBeNull();
  });

  it('closes on a tap', () => {
    const { getByTestId, queryByTestId } = renderWithProviders(<PopupHost />);
    act(() => popup.notice('Готово'));
    fireEvent.press(getByTestId('popup-banner'));
    expect(queryByTestId('popup-banner')).toBeNull();
  });

  it('lets a newer banner live its full time', () => {
    const { getByText } = renderWithProviders(<PopupHost />);
    act(() => popup.error('Первая'));
    act(() => jest.advanceTimersByTime(BANNER_MS - 500));
    act(() => popup.error('Вторая'));
    act(() => jest.advanceTimersByTime(1000));
    expect(getByText('Вторая')).toBeTruthy();
  });
});
