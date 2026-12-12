// First screen: client or barber. A first visit continues to the introduction
// for that role; later it returns to the screen that asked to switch.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn } from 'react-native-reanimated';
import { BackButton } from '../src/atoms/BackButton';
import { Icon } from '../src/atoms/Icon';
import { PressableScale } from '../src/atoms/PressableScale';
import { Text } from '../src/atoms/Text';
import { AuthTopBar } from '../src/molecules/AuthTopBar';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import type { UserRole } from '../src/lib/auth';
import { useEntryStore } from '../src/lib/entry';
import { hapticSelection } from '../src/lib/haptics';
import type { AppTheme } from '../src/lib/restyle';
import { useCanGoBack } from '../src/lib/useCanGoBack';

const ROLES: Array<{
  role: UserRole;
  icon: 'user' | 'calendar';
  descriptionKey: string;
}> = [
  {
    role: 'client',
    icon: 'user',
    descriptionKey: 'selectRole.clientDesc',
  },
  {
    role: 'barber',
    icon: 'calendar',
    descriptionKey: 'selectRole.barberDesc',
  },
];

export default function SelectRoleScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { t } = useTranslation();
  const seenOnboarding = useEntryStore((s) => s.seenOnboarding);
  const chooseRole = useEntryStore((s) => s.chooseRole);

  function onSelect(role: UserRole) {
    hapticSelection();
    void chooseRole(role);
    if (!seenOnboarding) router.push('/onboarding');
    else if (router.canGoBack()) router.back();
    else router.replace('/(auth)/signup' as any);
  }

  return (
    <ScreenLayout>
      <AuthTopBar>{canGoBack ? <BackButton /> : null}</AuthTopBar>

      <Animated.View entering={FadeIn.duration(240)} style={styles.head}>
        <Text style={[styles.title, { color: theme.colors.fg }]}>{t('selectRole.title')}</Text>
      </Animated.View>

      <View style={styles.cards}>
        {ROLES.map((item) => (
          <Animated.View
            key={item.role}
            entering={FadeIn.duration(240)}
            style={styles.cell}
          >
            <PressableScale
              onPress={() => onSelect(item.role)}
              containerStyle={styles.cell}
              style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              accessibilityRole="button"
              testID={`role-${item.role}`}
            >
              <View style={styles.cardInner}>
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.surface2 }]}>
                  <Icon name={item.icon} size={22} color={theme.colors.fg} />
                </View>
                <View style={styles.copy}>
                  <Text style={[styles.cardTitle, { color: theme.colors.fg }]}>
                    {t(`profile.role.${item.role}`)}
                  </Text>
                  <Text style={[styles.cardBody, { color: theme.colors.muted }]}>
                    {t(item.descriptionKey)}
                  </Text>
                </View>
                <View style={styles.arrow}>
                  <Icon name="chevron-right" size={20} color={theme.colors.muted2} />
                </View>
              </View>
            </PressableScale>
          </Animated.View>
        ))}
      </View>

      <Pressable
        onPress={() => router.push('/browse' as any)}
        style={styles.browse}
        accessibilityRole="button"
        testID="browse-barbers"
      >
        <Text style={[styles.browseText, { color: theme.colors.fg }]}>{t('selectRole.browse')}</Text>
      </Pressable>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  browse: { alignItems: 'center', paddingBottom: 20, paddingTop: 4 },
  browseText: { fontSize: 15, fontWeight: '600' },
  head: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 22 },
  title: { marginTop: 4, fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  cards: { flex: 1, paddingHorizontal: 20, gap: 16, paddingBottom: 16 },
  cell: { flex: 1 },
  card: { flex: 1, borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  cardInner: { flex: 1, padding: 24 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { marginTop: 16 },
  cardTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  cardBody: { marginTop: 6, fontSize: 14, lineHeight: 22 },
  arrow: {
    position: 'absolute',
    bottom: 20,
    right: 20,
  },
});
