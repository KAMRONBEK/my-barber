// A pressable that gives a little under the finger and returns, with no bounce.

import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const PRESS = { duration: 110, easing: Easing.out(Easing.quad) } as const;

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
          scale.value = withTiming(pressedScale, PRESS);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.value = withTiming(1, PRESS);
          onPressOut?.(event);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};
