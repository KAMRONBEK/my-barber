import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import { MapCover, MAP_COVER_TIMEOUT_MS } from '../molecules/MapCover';
import { initialsOf } from '../lib/initials';
import { formatDistanceKm } from '../lib/maps';
import { formatPriceRange } from '../lib/format';
import { useMapFraming, MAP_SETTLE_MS } from '../lib/useMapFraming';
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

describe('price range', () => {
  it('shows one price when both ends match', () => {
    expect(formatPriceRange(82000, 82000)).not.toContain('–');
    expect(formatPriceRange(50000, 80000)).toContain('–');
  });
});

describe('map framing', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const points = [
    { latitude: 41.31, longitude: 69.27 },
    { latitude: 41.35, longitude: 69.29 },
  ];
  const edgePadding = { top: 200, right: 40, bottom: 260, left: 40 };

  it('frames the pins without animation before uncovering the map', () => {
    const fitMarkers = jest.fn();
    const mapRef = { current: { fitMarkers } } as never;
    const hook = renderHook(
      (props: { mapLoaded: boolean; pending: boolean }) =>
        useMapFraming({ mapRef, points, edgePadding, ...props }),
      { initialProps: { mapLoaded: false, pending: true } },
    );
    expect(fitMarkers).not.toHaveBeenCalled();

    hook.rerender({ mapLoaded: true, pending: false });
    expect(fitMarkers).toHaveBeenCalledWith(points, { durationSeconds: 0, edgePadding });
    expect(hook.result.current).toBe(false);

    act(() => {
      jest.advanceTimersByTime(MAP_SETTLE_MS);
    });
    expect(hook.result.current).toBe(true);
    expect(fitMarkers).toHaveBeenCalledTimes(1);
  });

  it('keeps the map covered while the pins are loading', () => {
    const hook = renderHook(() =>
      useMapFraming({
        mapRef: { current: null },
        mapLoaded: true,
        pending: true,
        points: [],
        edgePadding,
      }),
    );
    act(() => {
      jest.advanceTimersByTime(MAP_SETTLE_MS * 4);
    });
    expect(hook.result.current).toBe(false);
  });
});
