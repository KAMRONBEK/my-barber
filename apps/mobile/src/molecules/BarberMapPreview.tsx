// Embedded Yandex map preview with a single barber avatar marker (profile / detail screens).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { YandexMapView } from 'expo-yandex-mapkit';
import { useTheme } from '@shopify/restyle';
import { Icon } from '../atoms/Icon';
import { cameraForCoordinate } from '../lib/maps';
import { useMapTheme } from '../lib/useMapTheme';
import { BarberMapMarker } from './BarberMapMarker';
import { MapCover } from './MapCover';
import type { AppTheme } from '../lib/restyle';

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
  const theme = useTheme<AppTheme>();
  const [loaded, setLoaded] = useState(false);

  return (
    <View style={[styles.container, { height }]}>
      <YandexMapView
        style={StyleSheet.absoluteFillObject}
        cameraPosition={cameraForCoordinate(coordinate)}
        animated={false}
        {...mapTheme}
        interactiveDisabled
        onMapLoaded={() => setLoaded(true)}
      >
        <BarberMapMarker
          point={coordinate}
          avatarUri={avatarUri}
          initials={initials}
          rating={rating}
          selected
        />
      </YandexMapView>
      <MapCover loaded={loaded}>
        <Icon name="pin" size={22} color={theme.colors.muted2} />
      </MapCover>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
