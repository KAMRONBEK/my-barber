// A swipe over some content steps to the one before or after it: the day before,
// the next tab. The content follows the finger, leaves the way it was pushed,
// and the new one comes in from the other side. A mostly vertical drag is left
// to the list inside.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { hapticSelection } from '../lib/haptics';
import { EDGE_GIVE, settledIndex } from '../lib/swipe';

// Short on purpose: the swipe is a quick answer to the finger, not a show.
const LEAVE = { duration: 110, easing: Easing.out(Easing.quad) } as const;
const ENTER = { duration: 170, easing: Easing.out(Easing.cubic) } as const;
const BACK = { duration: 160, easing: Easing.out(Easing.cubic) } as const;
/** If the new day never arrives (the step was refused), the content returns. */
const GIVE_UP_MS = 900;

export interface StepSwipeProps {
  /** Changes whenever other content is open, however it was reached. */
  stepKey: string;
  /** -1 for the one before, 1 for the one after. */
  onStep: (delta: -1 | 1) => void;
  /** False at the ends of a fixed set (the first or last tab): the content only gives a little. */
  hasPrev?: boolean;
  hasNext?: boolean;
  /** Fills its parent (a screen's body). Off inside a scrolled page, where height follows the content. */
  fill?: boolean;
  children: React.ReactNode;
}

export const StepSwipe: React.FC<StepSwipeProps> = ({
  stepKey,
  onStep,
  hasPrev = true,
  hasNext = true,
  fill = true,
  children,
}) => {
  const [width, setWidth] = useState(0);
  const pageWidth = useSharedValue(0);
  const offset = useSharedValue(0);
  // Which side the next day comes from; 0 when the day changed without a swipe.
  const comingFrom = useSharedValue(0);
  // The new content comes in once the old has left AND the new has been drawn.
  const gone = useSharedValue(false);
  const drawn = useSharedValue(false);
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastKey = useRef(stepKey);

  const comeIn = useCallback(() => {
    'worklet';
    if (!gone.value || !drawn.value) return;
    gone.value = false;
    drawn.value = false;
    const from = comingFrom.value;
    comingFrom.value = 0;
    // The new content starts beyond the edge it comes from, then settles in.
    offset.value = from * pageWidth.value;
    offset.value = withTiming(0, ENTER);
  }, [gone, drawn, comingFrom, offset, pageWidth]);

  useEffect(() => {
    if (lastKey.current === stepKey) return;
    lastKey.current = stepKey;
    clearTimeout(giveUp.current);
    // A change nobody swiped (a tap on a tab, the Today link) has nothing to animate.
    if (comingFrom.value === 0) return;
    drawn.value = true;
    runOnUI(comeIn)();
  }, [stepKey, comingFrom, drawn, comeIn]);

  useEffect(() => () => clearTimeout(giveUp.current), []);

  const step = useCallback(
    (delta: -1 | 1) => {
      hapticSelection();
      onStep(delta);
      // If the day does not change, bring the content back instead of leaving it away.
      giveUp.current = setTimeout(() => {
        comingFrom.value = 0;
        gone.value = false;
        drawn.value = false;
        offset.value = withTiming(0, BACK);
      }, GIVE_UP_MS);
    },
    [onStep, comingFrom, gone, drawn, offset],
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      const towardMissing = (e.translationX > 0 && !hasPrev) || (e.translationX < 0 && !hasNext);
      offset.value = towardMissing ? e.translationX * EDGE_GIVE : e.translationX;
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
      if (delta === 0 || (delta < 0 && !hasPrev) || (delta > 0 && !hasNext)) {
        offset.value = withTiming(0, BACK);
        return;
      }
      // Pushed left shows the next day, which then arrives from the right.
      comingFrom.value = delta;
      gone.value = false;
      drawn.value = false;
      // The next content is prepared while this one is still leaving.
      runOnJS(step)(delta as -1 | 1);
      offset.value = withTiming(-delta * w, LEAVE, (finished) => {
        if (finished) {
          gone.value = true;
          comeIn();
        }
      });
    });

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View
      style={fill ? styles.clip : styles.clipAuto}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        setWidth(w);
        pageWidth.value = w;
      }}
      testID="day-swipe"
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={[fill ? styles.body : null, slide, width > 0 ? { width } : null]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  clipAuto: { overflow: 'hidden' },
  body: { flex: 1 },
});
