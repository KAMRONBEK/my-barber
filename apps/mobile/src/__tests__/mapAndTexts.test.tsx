import React from 'react';
import { act } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import { MapCover, MAP_COVER_TIMEOUT_MS } from '../molecules/MapCover';
import { initialsOf } from '../lib/initials';
import { formatDistanceKm } from '../lib/maps';
import i18n from '../lib/i18n';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    FadeOut: { duration: () => undefined },
  };
});

describe('initials', () => {
  it('takes the first letter of each of the first two words', () => {
    expect(initialsOf('Dev Barber')).toBe('DB');
    expect(initialsOf('  ali ')).toBe('A');
    expect(initialsOf('Anvar Usta Aka')).toBe('AU');
    expect(initialsOf('')).toBe('');
  });
});

describe('distance', () => {
  afterAll(async () => {
    await i18n.changeLanguage('uz');
  });

  it('uses the units of the app language', async () => {
    await i18n.changeLanguage('ru');
    expect(formatDistanceKm(0.585)).toBe('585 м');
    expect(formatDistanceKm(5.2)).toBe('5,2 км');
    expect(formatDistanceKm(1200)).toBe('1200 км');
    await i18n.changeLanguage('uz');
    expect(formatDistanceKm(13.4)).toBe('13 km');
  });
});

describe('map cover', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is gone once the map has loaded', () => {
    expect(renderWithProviders(<MapCover loaded />).toJSON()).toBeNull();
  });

  it('gives way even if the map never reports loading', () => {
    const view = renderWithProviders(<MapCover loaded={false} />);
    expect(view.toJSON()).not.toBeNull();
    act(() => {
      jest.advanceTimersByTime(MAP_COVER_TIMEOUT_MS);
    });
    expect(view.toJSON()).toBeNull();
  });
});
