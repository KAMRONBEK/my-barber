// Three slides about the chosen role. They follow the finger; the icon and
// text drift at different speeds and the dots stretch with the scroll. The
// buttons stay put whatever the length of the text.

import React, { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { BackButton } from '../src/atoms/BackButton';
import { Button } from '../src/atoms/Button';
import { Icon, type IconName } from '../src/atoms/Icon';
import { Text } from '../src/atoms/Text';
import { AuthTopBar } from '../src/molecules/AuthTopBar';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import type { UserRole } from '../src/lib/auth';
import { useEntryStore } from '../src/lib/entry';
import { hapticSelection } from '../src/lib/haptics';
import type { AppTheme } from '../src/lib/restyle';
import { useCanGoBack } from '../src/lib/useCanGoBack';

const SLIDES: Record<UserRole, Array<{ key: string; icon: IconName }>> = {
  client: [
    { key: 'find', icon: 'search' },
    { key: 'book', icon: 'calendar' },
    { key: 'manage', icon: 'heart' },
  ],
  barber: [
    { key: 'found', icon: 'pin' },
    { key: 'requests', icon: 'inbox' },
    { key: 'income', icon: 'trending-up' },
  ],
};

export default function OnboardingScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const role = useEntryStore((s) => s.role);
  const finishOnboarding = useEntryStore((s) => s.finishOnboarding);
  const slides = SLIDES[role];

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const [page, setPage] = useState(0);
  const finishing = useRef(false);
  const isLast = page === slides.length - 1;

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  function onSettled(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    await finishOnboarding();
    router.replace('/(auth)/signup' as any);
  }

  function onNext() {
    if (isLast) {
      void finish();
      return;
    }
    hapticSelection();
    const next = page + 1;
    // The label follows at once, not after the scroll settles.
    setPage(next);
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
  }

  // "Skip" has nothing left to skip on the last slide.
  const skipStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollX.value,
      [(slides.length - 2) * width, (slides.length - 1) * width],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <ScreenLayout>
      <AuthTopBar>{canGoBack ? <BackButton /> : null}</AuthTopBar>

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onSettled}
        scrollEventThrottle={16}
        testID="onboarding-slides"
      >
        {slides.map((slide, i) => (
          <Slide
            key={`${role}-${slide.key}`}
            index={i}
            width={width}
            scrollX={scrollX}
            icon={slide.icon}
            title={t(`onboarding.${role}.${slide.key}.title`)}
            body={t(`onboarding.${role}.${slide.key}.body`)}
          />
        ))}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.dots}>
          {slides.map((slide, i) => (
            <Dot key={slide.key} index={i} width={width} scrollX={scrollX} />
          ))}
        </View>
        <Button
          fullWidth
          label={t(isLast ? 'onboarding.start' : 'onboarding.next')}
          onPress={onNext}
          testID="onboarding-next"
        />
        <Animated.View style={skipStyle}>
          <Pressable
            onPress={() => void finish()}
            disabled={isLast}
            style={styles.skip}
            accessibilityRole="button"
            testID="onboarding-skip"
          >
            <Text style={{ color: theme.colors.muted, fontSize: 14, fontWeight: '600' }}>
              {t('onboarding.skip')}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </ScreenLayout>
  );
}

interface PageProps {
  index: number;
  width: number;
  scrollX: SharedValue<number>;
}

const Slide: React.FC<PageProps & { icon: IconName; title: string; body: string }> = ({
  index,
  width,
  scrollX,
  icon,
  title,
  body,
}) => {
  const theme = useTheme<AppTheme>();
  const range = [(index - 1) * width, index * width, (index + 1) * width];

  const art = useAnimatedStyle(() => ({
    opacity: interpolate(scrollX.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(scrollX.value, range, [width * 0.3, 0, -width * 0.3]) },
      { scale: interpolate(scrollX.value, range, [0.6, 1, 0.6], Extrapolation.CLAMP) },
    ],
  }));
  const copy = useAnimatedStyle(() => ({
    opacity: interpolate(scrollX.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(scrollX.value, range, [width * 0.12, 0, -width * 0.12]) },
    ],
  }));

  return (
    <View style={[styles.slide, { width }]}>
      <View style={styles.artArea}>
        <Animated.View entering={FadeIn.duration(420)}>
          <Animated.View style={[styles.ringOuter, { borderColor: theme.colors.border }, art]}>
            <View style={[styles.ringInner, { backgroundColor: theme.colors.surface2 }]}>
              <View style={[styles.disc, { backgroundColor: theme.colors.accent }]}>
                <Icon name={icon} size={44} color={theme.colors.onAccent} strokeWidth={1.6} />
              </View>
            </View>
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.copy, copy]}>
        <Text style={[styles.title, { color: theme.colors.fg }]}>{title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>{body}</Text>
      </Animated.View>
    </View>
  );
};

const Dot: React.FC<PageProps> = ({ index, width, scrollX }) => {
  const theme = useTheme<AppTheme>();
  const range = [(index - 1) * width, index * width, (index + 1) * width];
  const style = useAnimatedStyle(() => ({
    width: interpolate(scrollX.value, range, [8, 24, 8], Extrapolation.CLAMP),
    opacity: interpolate(scrollX.value, range, [0.25, 1, 0.25], Extrapolation.CLAMP),
  }));
  return <Animated.View style={[styles.dot, { backgroundColor: theme.colors.accent }, style]} />;
};

const styles = StyleSheet.create({
  slide: { flex: 1 },
  artArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ringOuter: {
    width: 236,
    height: 236,
    borderRadius: 118,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: 180,
    height: 180,
    borderRadius: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Room for a two-line title and body, so the art sits at one height.
  copy: { minHeight: 168, paddingHorizontal: 28 },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  body: { marginTop: 12, fontSize: 15, lineHeight: 23, textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 8, gap: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingBottom: 12 },
  dot: { height: 8, borderRadius: 4 },
  skip: { height: 40, alignItems: 'center', justifyContent: 'center' },
});
