// Pages side by side, like the system calendar: the page you leave and the one
// you arrive at move together under the finger, and after the finger lifts a
// spring carries on from its speed. Pages sit at fixed places along a long row;
// only the row moves, so nothing is redrawn or jumps when the page changes.
// A mostly vertical drag is left to the list inside a page.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { hapticSelection } from '../lib/haptics';
import { EDGE_GIVE, settledIndex } from '../lib/swipe';

/** Quick and firm, no bounce: it lands where the finger was heading. */
/**
 * Android's back gesture starts at either side of the screen. The pager leaves that
 * strip to the system, so a swipe from the edge goes back instead of being lost
 * to a page change (and, on a tab, instead of closing the app by accident).
 * A negative hit slop makes the touch area smaller.
 */
const ANDROID_EDGE = 24;
const EDGE_INSET =
  Platform.OS === 'android' ? { left: -ANDROID_EDGE, right: -ANDROID_EDGE } : undefined;

const SPRING = { stiffness: 320, damping: 32, mass: 1, overshootClamping: true } as const;

export interface PagerProps {
  /** The open page. Any whole number; neighbours are index - 1 and index + 1. */
  index: number;
  onIndexChange: (index: number) => void;
  renderPage: (index: number) => React.ReactNode;
  /** The first and last page of a fixed set (tabs). Left out for an endless run (days). */
  min?: number;
  max?: number;
  /** Draw the neighbours at rest too, so they are ready before a finger touches. Off for heavy pages. */
  preload?: boolean;
  /** The row is as tall as the open page, for pages inside a scrolled screen. Otherwise it fills its parent. */
  autoHeight?: boolean;
  testID?: string;
}

export const Pager: React.FC<PagerProps> = ({
  index,
  onIndexChange,
  renderPage,
  min,
  max,
  preload = false,
  autoHeight = false,
  testID,
}) => {
  const lo = min ?? -1e9;
  const hi = max ?? 1e9;

  const [width, setWidth] = useState(0);
  const [moving, setMoving] = useState(false);
  const [heights, setHeights] = useState<Record<number, number>>({});
  // Page numbers are counted from here, so places along the row stay small.
  const origin = useRef(index).current;

  const pageWidth = useSharedValue(0);
  const cur = useSharedValue(index);
  const base = useSharedValue(0);
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  // The last page this pager chose itself, to tell a swipe from a change made elsewhere.
  const chosen = useRef(index);

  useEffect(() => {
    if (index === chosen.current) return;
    chosen.current = index;
    // Changed from outside (the week strip, the Today link): no travel, just be there.
    cancelAnimation(x);
    cur.value = index;
    base.value = -(index - origin) * pageWidth.value;
    x.value = 0;
  }, [index, origin, cur, base, x, pageWidth]);

  const onWidth = useCallback(
    (w: number) => {
      setWidth(w);
      pageWidth.value = w;
      base.value = -(cur.value - origin) * w;
      x.value = 0;
    },
    [base, cur, origin, pageWidth, x],
  );

  // The caller's function changes on every render; the gesture must not.
  const notify = useRef(onIndexChange);
  notify.current = onIndexChange;
  const commit = useCallback((next: number) => {
    chosen.current = next;
    hapticSelection();
    notify.current(next);
  }, []);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop(EDGE_INSET ?? 0)
        .activeOffsetX([-10, 10])
        .failOffsetY([-14, 14])
        .onStart(() => {
          // Catching a page that is still settling carries on from where it is.
          cancelAnimation(x);
          start.value = x.value;
          runOnJS(setMoving)(true);
        })
        .onUpdate((e) => {
          let v = start.value + e.translationX;
          if (v > 0 && cur.value <= lo) v *= EDGE_GIVE;
          else if (v < 0 && cur.value >= hi) v *= EDGE_GIVE;
          x.value = v;
        })
        .onEnd((e) => {
          const w = pageWidth.value;
          let delta =
            settledIndex({
              index: 1,
              count: 3,
              translation: x.value,
              velocity: e.velocityX,
              width: w,
            }) - 1;
          if ((delta > 0 && cur.value >= hi) || (delta < 0 && cur.value <= lo)) delta = 0;
          if (delta !== 0) {
            // The page number moves on now; the row is shifted by the same amount so
            // nothing on screen changes, and the spring carries the rest of the way.
            cur.value += delta;
            base.value -= delta * w;
            x.value += delta * w;
            runOnJS(commit)(cur.value);
          }
          x.value = withSpring(0, { ...SPRING, velocity: e.velocityX }, (finished) => {
            if (finished) runOnJS(setMoving)(false);
          });
        })
        .onFinalize((_e, success) => {
          if (!success) {
            x.value = withSpring(0, SPRING, (finished) => {
              if (finished) runOnJS(setMoving)(false);
            });
          }
        }),
    [lo, hi, commit, cur, base, x, start, pageWidth],
  );

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: base.value + x.value }] }));

  const shown = [index - 1, index, index + 1].filter(
    (i) => i >= lo && i <= hi && (i === index || preload || moving),
  );
  const open = heights[index] ?? 0;
  const tallest = Math.max(open, ...shown.map((i) => heights[i] ?? 0));
  const height = moving ? tallest : open;

  return (
    // The gesture sits on the fixed frame, not on the row that slides: the handler only
    // takes touches inside the bounds of the view it is on, and the row has left its own
    // bounds after the first page change.
    <GestureDetector gesture={pan}>
      <View
        style={[styles.clip, autoHeight ? (height > 0 ? { height } : null) : styles.fill]}
        onLayout={(e) => onWidth(e.nativeEvent.layout.width)}
        testID={testID}
      >
        <Animated.View style={[styles.row, slide, { width }]}>
          {width > 0
            ? shown.map((i) => (
                <View
                  key={i}
                  style={[
                    styles.page,
                    autoHeight ? null : styles.pageFill,
                    { width, left: (i - origin) * width },
                  ]}
                  pointerEvents={i === index ? 'auto' : 'none'}
                  accessibilityElementsHidden={i !== index}
                  importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    setHeights((prev) => (prev[i] === h ? prev : { ...prev, [i]: h }));
                  }}
                >
                  {renderPage(i)}
                </View>
              ))
            : null}
        </Animated.View>
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', width: '100%' },
  fill: { flex: 1 },
  row: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  page: { position: 'absolute', top: 0 },
  pageFill: { bottom: 0 },
});
