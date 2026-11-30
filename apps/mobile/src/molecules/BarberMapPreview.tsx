// Embedded Yandex map preview with a single barber avatar marker (profile / detail screens).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { YandexMapView } from 'expo-yandex-mapkit';
import { cameraForCoordinate } from '../lib/maps';
import { useMapTheme } from '../lib/useMapTheme';
import { BarberMapMarker } from './BarberMapMarker';

export interface BarberMapPreviewProps {
  coordinate: { latitude: number; longitude: number };
  avatarUri?: string | null;
  initials?: string;
  rating?: number;
  height?: number;
}

export const BarberMapPreview: React.FC<BarberMapPreviewProps> = ({
  coordinate,
  avatarUri,
  initials,
  rating,
  height = 160,
}) => {
  const mapTheme = useMapTheme();

  return (
    <View style={[styles.container, { height }]}>
      <YandexMapView
        style={StyleSheet.absoluteFillObject}
        cameraPosition={cameraForCoordinate(coordinate)}
        animated={false}
        {...mapTheme}
        interactiveDisabled
      >
        <BarberMapMarker
          point={coordinate}
          avatarUri={avatarUri}
          initials={initials}
          rating={rating}
          selected
        />
      </YandexMapView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
