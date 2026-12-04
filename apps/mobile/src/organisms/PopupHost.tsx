// Draws the app's popups (see `lib/popup.ts`): a card for a question, a banner
// for a message. Mounted once, at the root, above every screen.

import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@shopify/restyle';
import { Text } from '../atoms/Text';
import { Icon } from '../atoms/Icon';
import { usePopupStore, type PopupBanner, type PopupButton } from '../lib/popup';
import { hapticPress } from '../lib/haptics';
import type { AppTheme } from '../lib/restyle';

/** Long enough to read two lines, short enough not to get in the way. */
export const BANNER_MS = 4000;
/** The longest label that fits half the card on a narrow phone. */
const SHORT_LABEL = 11;

export const PopupHost: React.FC = () => (
  <>
    <CardLayer />
    <BannerLayer />
  </>
);

const CardLayer: React.FC = () => {
  const theme = useTheme<AppTheme>();
  const card = usePopupStore((s) => s.card);
  const closeCard = usePopupStore((s) => s.closeCard);
  if (!card) return null;

  const cancel = card.buttons.find((b) => b.style === 'cancel');
  const answer = (button: PopupButton) => {
    hapticPress();
    closeCard();
    button.onPress?.();
  };
  // Two answers sit side by side; more than that, or a long one, stack.
  const stacked = card.buttons.length > 2 || card.buttons.some((b) => b.text.length > SHORT_LABEL);

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => (cancel ? answer(cancel) : closeCard())}
    >
      <View style={[styles.dim, { backgroundColor: theme.colors.overlay }]}>
        <Animated.View
          entering={FadeIn.duration(160)}
          style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          accessibilityViewIsModal
          accessibilityRole="alert"
          testID="popup-card"
        >
          <Text style={{ color: theme.colors.fg, fontSize: 18, fontWeight: '600', letterSpacing: -0.2 }}>
            {card.title}
          </Text>
          {card.message ? (
            <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 }}>
              {card.message}
            </Text>
          ) : null}
          <View
            style={[styles.buttons, { flexDirection: stacked ? 'column' : 'row' }]}
            testID="popup-buttons"
          >
            {card.buttons.map((button, i) => (
              <CardButton key={`${button.text}-${i}`} button={button} stacked={stacked} onPress={answer} />
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const CardButton: React.FC<{
  button: PopupButton;
  stacked: boolean;
  onPress: (b: PopupButton) => void;
}> = ({ button, stacked, onPress }) => {
  const theme = useTheme<AppTheme>();
  const look =
    button.style === 'destructive'
      ? { bg: theme.colors.danger, fg: theme.colors.onAccent }
      : button.style === 'cancel'
        ? { bg: theme.colors.surface2, fg: theme.colors.fg }
        : { bg: theme.colors.accent, fg: theme.colors.onAccent };
  return (
    <Pressable
      onPress={() => onPress(button)}
      accessibilityRole="button"
      android_ripple={{ color: 'rgba(128,128,128,0.25)' }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: look.bg, opacity: pressed ? 0.85 : 1 },
        stacked ? null : styles.flex,
      ]}
    >
      <Text style={{ color: look.fg, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>
        {button.text}
      </Text>
    </Pressable>
  );
};

const BannerLayer: React.FC = () => {
  const banner = usePopupStore((s) => s.banner);
  const closeBanner = usePopupStore((s) => s.closeBanner);

  // A new banner restarts the clock; an old one never closes a newer one.
  useEffect(() => {
    if (!banner) return;
    const id = banner.id;
    const timer = setTimeout(() => closeBanner(id), BANNER_MS);
    return () => clearTimeout(timer);
  }, [banner, closeBanner]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {banner ? <Banner key={banner.id} banner={banner} onClose={() => closeBanner(banner.id)} /> : null}
    </View>
  );
};

const Banner: React.FC<{ banner: PopupBanner; onClose: () => void }> = ({ banner, onClose }) => {
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  const error = banner.kind === 'error';

  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(160)}
      style={[
        styles.banner,
        { top: insets.top + 8, backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <Pressable
        onPress={onClose}
        accessibilityRole="alert"
        accessibilityLabel={banner.message ? `${banner.title}. ${banner.message}` : banner.title}
        style={styles.bannerBody}
        testID="popup-banner"
      >
        <View
          style={[styles.bannerIcon, { backgroundColor: error ? theme.colors.dangerSoft : theme.colors.infoSoft }]}
        >
          <Icon
            name={error ? 'alert' : 'info'}
            size={18}
            color={error ? theme.colors.danger : theme.colors.info}
          />
        </View>
        <View style={styles.flex}>
          <Text style={{ color: theme.colors.fg, fontSize: 14, fontWeight: '600' }}>{banner.title}</Text>
          {banner.message ? (
            <Text style={{ color: theme.colors.muted, fontSize: 13, marginTop: 2 }}>{banner.message}</Text>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dim: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
  },
  buttons: { gap: 10, marginTop: 20 },
  button: {
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerBody: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  bannerIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
