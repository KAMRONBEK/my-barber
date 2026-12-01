// The salon point picker: when the phone cannot name a spot, the barber must
// still be able to finish by writing the address.

import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import LocationPicker from '../../app/location-picker';
import { useLocationPickerStore } from '../lib/locationPicker';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, FadeOut: { duration: () => undefined } };
});

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const R = require('react');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => R.createElement(R.Fragment, null, children),
    SafeAreaView: ({ children }: { children: React.ReactNode }) => R.createElement(R.Fragment, null, children),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
    initialWindowMetrics: { insets, frame: { x: 0, y: 0, width: 390, height: 844 } },
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('expo-yandex-mapkit', () => {
  const R = require('react');
  const { View: V } = require('react-native');
  const Map = R.forwardRef((_: unknown, ref: React.Ref<unknown>) => {
    R.useImperativeHandle(ref, () => ({ setCenter: jest.fn() }));
    return R.createElement(V);
  });
  return { YandexMapView: Map };
});

const mockReverse = jest.fn();
jest.mock('expo-location', () => ({
  reverseGeocodeAsync: (...args: unknown[]) => mockReverse(...args),
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

describe('location picker', () => {
  beforeEach(() => {
    useLocationPickerStore.setState({ result: null } as never);
  });

  it('lets the address be typed when none is found', async () => {
    mockReverse.mockResolvedValue([]);
    const { findByTestId, getByTestId } = renderWithProviders(<LocationPicker />);

    const field = await findByTestId('location-picker-address');
    expect(getByTestId('location-picker-confirm').props.accessibilityState?.disabled).toBe(true);

    fireEvent.changeText(field, 'Chilanzar, 12');
    await waitFor(() =>
      expect(getByTestId('location-picker-confirm').props.accessibilityState?.disabled).toBeFalsy(),
    );
  });

  it('does not ask for a typed address when one is found', async () => {
    mockReverse.mockResolvedValue([{ street: 'Navoi', streetNumber: '1', city: 'Tashkent' }]);
    const { queryByTestId, findByText } = renderWithProviders(<LocationPicker />);
    await findByText(/Navoi/);
    expect(queryByTestId('location-picker-address')).toBeNull();
  });
});
