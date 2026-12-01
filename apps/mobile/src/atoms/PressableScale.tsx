// A pressable that gives a little under the finger and returns, with no bounce.

import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const PRESS = { duration: 110, easing: Easing.out(Easing.quad) } as const;
/** Android's touch ripple; neutral enough for light and dark surfaces. */
const RIPPLE = { color: 'rgba(128,128,128,0.25)' } as const;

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
  // Someone who asked the phone for less motion gets none: the ripple and the
  // haptic still answer the touch.
  const reduceMotion = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[containerStyle, animated]}>
      <Pressable
        android_ripple={RIPPLE}
        {...props}
        style={style}
        onPressIn={(event) => {
          if (!reduceMotion) scale.value = withTiming(pressedScale, PRESS);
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
