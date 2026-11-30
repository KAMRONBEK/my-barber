// A pressable that gives a little under the finger and springs back.

import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const SPRING = { damping: 18, stiffness: 320, mass: 0.7 } as const;

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Style of the wrapper that scales, e.g. `flex: 1` */
  containerStyle?: StyleProp<ViewStyle>;
  pressedScale?: number;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  style,
  containerStyle,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  ...props
}) => {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[containerStyle, animated]}>
      <Pressable
        {...props}
        style={style}
        onPressIn={(event) => {
          scale.value = withSpring(pressedScale, SPRING);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.value = withSpring(1, SPRING);
          onPressOut?.(event);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};
