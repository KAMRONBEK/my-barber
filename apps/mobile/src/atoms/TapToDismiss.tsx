// Wraps a screen's content so a tap on any empty spot closes the keyboard.
// Buttons and fields inside still take their own taps.

import React, { type PropsWithChildren } from 'react';
import { Keyboard, Pressable, type StyleProp, type ViewStyle } from 'react-native';

export const TapToDismiss: React.FC<PropsWithChildren<{ style?: StyleProp<ViewStyle> }>> = ({
  children,
  style,
}) => (
  <Pressable
    accessible={false}
    onPress={Keyboard.dismiss}
    style={[{ flexGrow: 1 }, style]}
    testID="tap-to-dismiss"
  >
    {children}
  </Pressable>
);
