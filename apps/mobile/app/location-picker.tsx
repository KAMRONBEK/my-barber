// Map-based address picker. Uber/Bolt-style: the map pans under a fixed
// center pin; the address for the pin's coordinate is reverse-geocoded on
// every pan. Confirm hands the result to whichever screen opened this one
// via useLocationPickerStore (see src/lib/locationPicker.ts).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  YandexMapView,
  type YandexMapViewRef,
  type CameraPositionChangeEvent,
} from 'expo-yandex-mapkit';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../src/atoms/Text';
import { Icon } from '../src/atoms/Icon';
import { Button } from '../src/atoms/Button';
import { Input } from '../src/atoms/Input';
import { ScreenHeader } from '../src/molecules/ScreenHeader';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import { MapCover } from '../src/molecules/MapCover';
import { DEFAULT_CAMERA, FOCUS_ZOOM } from '../src/lib/maps';
import { useMapTheme } from '../src/lib/useMapTheme';
import { useLocationPickerStore } from '../src/lib/locationPicker';
import { readUserCoordinate } from '../src/lib/useUserCoordinate';
import type { AppTheme } from '../src/lib/restyle';
import { formatAddress } from '../src/lib/formatAddress';

export default function LocationPickerScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<YandexMapViewRef>(null);
  const mapTheme = useMapTheme();
  const [mapLoaded, setMapLoaded] = useState(false);
  const setResult = useLocationPickerStore((s) => s.setResult);

  // Opens on the caller's current point when it has one.
  const params = useLocalSearchParams<{ latitude?: string; longitude?: string }>();
  const [initialCamera] = useState(() => {
    const latitude = Number(params.latitude);
    const longitude = Number(params.longitude);
    return params.latitude && params.longitude && !Number.isNaN(latitude + longitude)
      ? { ...DEFAULT_CAMERA, latitude, longitude, zoom: FOCUS_ZOOM }
      : DEFAULT_CAMERA;
  });
  const [coordinate, setCoordinate] = useState({
    latitude: initialCamera.latitude,
    longitude: initialCamera.longitude,
  });
  const [address, setAddress] = useState('');
  // When the phone cannot name the spot, the barber writes the address.
  const [typedAddress, setTypedAddress] = useState('');
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);

  const resolveAddress = useCallback(async (coord: { latitude: number; longitude: number }) => {
    setResolving(true);
    try {
      const places = await Location.reverseGeocodeAsync(coord);
      setAddress(places[0] ? formatAddress(places[0]) : '');
    } catch {
      setAddress('');
    } finally {
      setResolving(false);
    }
  }, []);

  // The map only reports movement, so the first address is looked up here.
  useEffect(() => {
    void resolveAddress(initialCamera);
  }, [initialCamera, resolveAddress]);

  // Yandex fires this continuously while the camera moves; only reverse-geocode
  // once the gesture settles (finished) to mirror onRegionChangeComplete.
  const onCameraPositionChanged = useCallback(
    (event: { nativeEvent: CameraPositionChangeEvent }) => {
      const { cameraPosition, finished } = event.nativeEvent;
      if (!finished) return;
      const coord = {
        latitude: cameraPosition.latitude,
        longitude: cameraPosition.longitude,
      };
      setCoordinate(coord);
      void resolveAddress(coord);
    },
    [resolveAddress],
  );

  const handleLocateMe = useCallback(async () => {
    setLocating(true);
    try {
      const coord = await readUserCoordinate(true);
      if (!coord) return;
      void mapRef.current?.setCenter(
        { ...coord, zoom: FOCUS_ZOOM },
        { durationSeconds: 0.5 },
      );
      setCoordinate(coord);
      void resolveAddress(coord);
    } finally {
      setLocating(false);
    }
  }, [resolveAddress]);

  const finalAddress = address || typedAddress.trim();

  const handleConfirm = useCallback(() => {
    if (!finalAddress) return;
    setResult({ address: finalAddress, ...coordinate });
    router.back();
  }, [finalAddress, coordinate, router, setResult]);

  // The strip under the sheet takes the sheet's colour.
  return (
    <ScreenLayout edgeToEdgeTop background="surface">
      <View style={styles.flex}>
        {/* TODO(user-location): re-add a "show user location" dot once
            expo-yandex-mapkit ships the user-location layer (roadmap v1).
            react-native-maps' showsUserLocation has no equivalent yet. */}
        <YandexMapView
          ref={mapRef}
          style={StyleSheet.absoluteFillObject}
          cameraPosition={initialCamera}
          {...mapTheme}
          onMapLoaded={() => setMapLoaded(true)}
          rotateGesturesEnabled={false}
          tiltGesturesEnabled={false}
          onCameraPositionChanged={onCameraPositionChanged}
        />

        <MapCover loaded={mapLoaded} />

        {/* Fixed center pin */}
        <View style={styles.pinWrap} pointerEvents="none">
          <Icon name="pin" size={36} color={theme.colors.accent} />
        </View>

        {/* Header */}
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 12, paddingBottom: 8, backgroundColor: `${theme.colors.bg}E6` },
          ]}
        >
          <ScreenHeader title={t('map.selectLocation')} tone="light" />
        </View>

        {/* Locate me FAB */}
        <Pressable
          onPress={handleLocateMe}
          style={[
            styles.locBtn,
            {
              bottom: 150,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {locating ? (
            <ActivityIndicator size="small" color={theme.colors.accent} />
          ) : (
            <Icon name="locate" size={18} color={theme.colors.accent} />
          )}
        </Pressable>

        {/* Confirm sheet */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrap}
        >
        <View
          style={[
            styles.sheet,
            {
              // The layout already keeps clear of the home indicator.
              paddingBottom: insets.bottom > 0 ? 4 : 16,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Icon name="pin" size={16} color={theme.colors.accent} />
            {resolving ? (
              <ActivityIndicator size="small" color={theme.colors.muted} />
            ) : (
              <Text
                style={{ flex: 1, fontSize: 14, fontWeight: '500', color: theme.colors.fg }}
                numberOfLines={2}
              >
                {address || t('map.noAddressFound')}
              </Text>
            )}
          </View>
          {!resolving && !address ? (
            <Input
              value={typedAddress}
              onChangeText={setTypedAddress}
              placeholder={t('map.typeAddress')}
              returnKeyType="done"
              style={{ marginBottom: 12 }}
              testID="location-picker-address"
            />
          ) : null}
          <Button
            fullWidth
            label={t('map.confirmLocation')}
            onPress={handleConfirm}
            disabled={resolving || !finalAddress}
            testID="location-picker-confirm"
          />
        </View>
        </KeyboardAvoidingView>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  pinWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -18,
    marginTop: -36,
  },
  locBtn: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },
  sheetWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    // The strip under the sheet continues it, so no line separates them.
    borderBottomWidth: 0,
  },
});
