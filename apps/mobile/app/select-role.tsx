// First screen: client or barber. A first visit continues to the introduction
// for that role; later it returns to the screen that asked to switch.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInDown } from 'react-native-reanimated';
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
  gradient: readonly [string, string, string];
}> = [
  {
    role: 'client',
    icon: 'user',
    descriptionKey: 'selectRole.clientDesc',
    gradient: ['#2c2c2c', '#1a1a1a', '#0d0d0d'],
  },
  {
    role: 'barber',
    icon: 'calendar',
    descriptionKey: 'selectRole.barberDesc',
    gradient: ['#242424', '#141414', '#0a0a0a'],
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

      <Animated.View entering={FadeInDown.duration(360)} style={styles.head}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted }]}>
          {t('selectRole.eyebrow')}
        </Text>
        <Text style={[styles.title, { color: theme.colors.fg }]}>{t('selectRole.title')}</Text>
      </Animated.View>

      <View style={styles.cards}>
        {ROLES.map((item, i) => (
          <Animated.View
            key={item.role}
            entering={FadeInDown.delay(110 + i * 90)
              .springify()
              .damping(18)}
            style={styles.cell}
          >
            <PressableScale
              onPress={() => onSelect(item.role)}
              containerStyle={styles.cell}
              style={[styles.card, { borderColor: theme.colors.border }]}
              accessibilityRole="button"
              testID={`role-${item.role}`}
            >
              <LinearGradient
                colors={item.gradient}
                start={{ x: 0.15, y: 0 }}
                end={{ x: 0.85, y: 1 }}
                style={styles.gradient}
              >
                <View style={styles.iconWrap}>
                  <Icon name={item.icon} size={22} color="#fff" />
                </View>
                <View style={styles.copy}>
                  <Text style={styles.cardTitle}>{t(`profile.role.${item.role}`)}</Text>
                  <Text style={styles.cardBody}>{t(item.descriptionKey)}</Text>
                </View>
                <View style={styles.arrow}>
                  <Icon name="arrow-right" size={18} color="#fff" />
                </View>
              </LinearGradient>
            </PressableScale>
          </Animated.View>
        ))}
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 22 },
  eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { marginTop: 12, fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  cards: { flex: 1, paddingHorizontal: 20, gap: 16, paddingBottom: 32 },
  cell: { flex: 1 },
  card: { flex: 1, borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  gradient: { flex: 1, padding: 24 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { marginTop: 16 },
  cardTitle: { fontSize: 22, fontWeight: '700', color: '#fff', letterSpacing: -0.3 },
  cardBody: { marginTop: 6, fontSize: 14, lineHeight: 22, color: 'rgba(255,255,255,0.72)' },
  arrow: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
