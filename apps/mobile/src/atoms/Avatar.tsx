// Avatar atom: the photo in a circle with a hairline border, or the initials
// on a flat surface when no photo is set.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@shopify/restyle';
import { Text } from './Text';
import { photoSource } from '../lib/photoSource';
import type { AppTheme } from '../lib/restyle';

export interface AvatarProps {
  size?: number;
  uri?: string | null;
  initials?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  size = 40,
  uri,
  initials,
}) => {
  const theme = useTheme<AppTheme>();

  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: theme.colors.border,
          borderWidth: StyleSheet.hairlineWidth,
          backgroundColor: theme.colors.surface2,
        },
      ]}
    >
      {uri ? (
        <Image
          source={photoSource(uri)}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
          contentFit="cover"
          transition={120}
        />
      ) : (
        <Text
          style={{
            color: theme.colors.fg,
            fontSize: size * 0.36,
            fontWeight: '600',
          }}
        >
          {(initials ?? '').slice(0, 2).toUpperCase()}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
