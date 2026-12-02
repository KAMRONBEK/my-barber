// A form with its main button pinned to the bottom. The button rides on the
// keyboard, frame by frame, and never moves with the length of the content.

import React, {
  useCallback,
  useEffect,
  useRef,
  type PropsWithChildren,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  KeyboardState,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { ScreenLayout } from './ScreenLayout';
import { TapToDismiss } from '../atoms/TapToDismiss';
import { RevealFocusedContext, revealDistance } from '../lib/revealContext';

/** Space between the button and the keyboard, or the bottom of the screen. */
const GAP = 12;
/** How long the footer takes to follow a change of the keyboard's height after it has opened. */
const GLIDE_MS = 180;
/** Long enough for the keyboard to arrive and the footer to settle. */
const KEYBOARD_MS = 340;

interface Props {
  /** Rows above the scrolling content: navigation, progress */
  header: ReactNode;
  footer: ReactNode;
  scrollRef?: RefObject<ScrollView | null>;
}

// iOS reports the keyboard's position while it moves, so the footer follows it
// frame by frame. Once the keyboard has stopped, its height can still change:
// the system adds its suggestion bar ("Passwords") a moment after it opens.
// That change glides instead of jumping.
const FollowingFooter: React.FC<PropsWithChildren<{ rest: number }>> = ({ rest, children }) => {
  const keyboard = useAnimatedKeyboard();
  const lift = useSharedValue(rest);
  useAnimatedReaction(
    () => ({ height: keyboard.height.value, state: keyboard.state.value }),
    (now) => {
      const target = Math.max(now.height + GAP, rest);
      const moving = now.state === KeyboardState.OPENING || now.state === KeyboardState.CLOSING;
      lift.value = moving ? target : withTiming(target, { duration: GLIDE_MS });
    },
  );
  const style = useAnimatedStyle(() => ({ paddingBottom: lift.value }));
  return <Animated.View style={[styles.footer, style]}>{children}</Animated.View>;
};

export const FormScreen: React.FC<PropsWithChildren<Props>> = ({
  header,
  footer,
  scrollRef,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const rest = Math.max(insets.bottom, GAP);
  const follows = Platform.OS === 'ios';
  const ownRef = useRef<ScrollView>(null);
  const scroll = scrollRef ?? ownRef;
  const offset = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Scrolls the focused field out from behind the keyboard and the button.
  const reveal = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        const field = TextInput.State.currentlyFocusedInput();
        const view = scroll.current;
        if (!field || !view) return;
        view.getNativeScrollRef()?.measureInWindow((_x, top, _w, height) => {
          field.measureInWindow((_fx, fieldTop, _fw, fieldHeight) => {
            const by = revealDistance(
              { top: fieldTop, height: fieldHeight },
              { top, height },
              GAP * 2,
            );
            if (by > 0) view.scrollTo({ y: offset.current + by, animated: true });
          });
        });
      },
      Keyboard.isVisible() ? 60 : KEYBOARD_MS,
    );
  }, [scroll]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', reveal);
    return () => {
      shown.remove();
      clearTimeout(timer.current);
    };
  }, [reveal]);
  const content = (
    <>
      {header}
      <ScrollView
        ref={scroll}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        // The phone and date pads have no "done" key; dragging closes them.
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <TapToDismiss>
          <RevealFocusedContext.Provider value={reveal}>{children}</RevealFocusedContext.Provider>
        </TapToDismiss>
      </ScrollView>
      {follows ? (
        <FollowingFooter rest={rest}>{footer}</FollowingFooter>
      ) : (
        <View style={[styles.footer, { paddingBottom: rest }]}>{footer}</View>
      )}
    </>
  );

  return (
    <ScreenLayout>
      {follows ? (
        <View style={styles.flex}>{content}</View>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          {content}
        </KeyboardAvoidingView>
      )}
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, flexGrow: 1 },
  footer: { paddingHorizontal: 24, paddingTop: 10, gap: 10 },
});
