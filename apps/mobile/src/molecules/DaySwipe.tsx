// A swipe over a day's content steps to the day before or after. The content
// follows the finger, leaves the way it was pushed, and the new day comes in
// from the other side. A mostly vertical drag is left to the list inside.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { hapticSelection } from '../lib/haptics';
import { settledIndex } from '../lib/swipe';

const LEAVE = { duration: 170, easing: Easing.in(Easing.quad) } as const;
const ENTER = { duration: 230, easing: Easing.out(Easing.cubic) } as const;
const BACK = { duration: 200, easing: Easing.out(Easing.cubic) } as const;
/** If the new day never arrives (the step was refused), the content returns. */
const GIVE_UP_MS = 600;

export interface DaySwipeProps {
  /** Changes whenever another day is open, however it was reached. */
  dayKey: string;
  /** -1 for the day before, 1 for the day after. */
  onStep: (delta: -1 | 1) => void;
  children: React.ReactNode;
}

export const DaySwipe: React.FC<DaySwipeProps> = ({ dayKey, onStep, children }) => {
  const [width, setWidth] = useState(0);
  const pageWidth = useSharedValue(0);
  const offset = useSharedValue(0);
  // Which side the next day comes from; 0 when the day changed without a swipe.
  const comingFrom = useSharedValue(0);
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastKey = useRef(dayKey);

  useEffect(() => {
    if (lastKey.current === dayKey) return;
    lastKey.current = dayKey;
    clearTimeout(giveUp.current);
    const from = comingFrom.value;
    comingFrom.value = 0;
    if (from === 0) return;
    // The new day starts beyond the edge it comes from, then settles in.
    offset.value = from * pageWidth.value;
    offset.value = withTiming(0, ENTER);
  }, [dayKey, comingFrom, offset, pageWidth]);

  useEffect(() => () => clearTimeout(giveUp.current), []);

  const step = useCallback(
    (delta: -1 | 1) => {
      hapticSelection();
      onStep(delta);
      // If the day does not change, bring the content back instead of leaving it away.
      giveUp.current = setTimeout(() => {
        comingFrom.value = 0;
        offset.value = withTiming(0, BACK);
      }, GIVE_UP_MS);
    },
    [onStep, comingFrom, offset],
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      offset.value = e.translationX;
    })
    .onEnd((e) => {
      const w = pageWidth.value;
      const next = settledIndex({
        index: 1,
        count: 3,
        translation: e.translationX,
        velocity: e.velocityX,
        width: w,
      });
      const delta = next - 1;
      if (delta === 0) {
        offset.value = withTiming(0, BACK);
        return;
      }
      // Pushed left shows the next day, which then arrives from the right.
      comingFrom.value = delta;
      offset.value = withTiming(-delta * w, LEAVE, (finished) => {
        if (finished) runOnJS(step)(delta as -1 | 1);
      });
    });

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View
      style={styles.clip}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        setWidth(w);
        pageWidth.value = w;
      }}
      testID="day-swipe"
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.body, slide, width > 0 ? { width } : null]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  body: { flex: 1 },
});
