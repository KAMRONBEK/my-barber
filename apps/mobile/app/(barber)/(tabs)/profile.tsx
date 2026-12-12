// Barber Profile tab screen.
// Full profile with info card, rating, stats, menu items.

import React, { useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTabScrollTop } from '../../../src/hooks/useTabScrollTop';
import { popup } from '../../../src/lib/popup';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../../src/atoms/Text';
import { Button } from '../../../src/atoms/Button';
import { Avatar } from '../../../src/atoms/Avatar';
import { Icon, type IconName } from '../../../src/atoms/Icon';
import { ScreenLayout } from '../../../src/templates/ScreenLayout';
import { HelpSheet, type HelpSheetRef } from '../../../src/molecules/HelpSheet';
import { useAuthStore } from '../../../src/lib/auth';
import { clearPushToken } from '../../../src/lib/pushToken';
import { cancelAllCompletionReminders } from '../../../src/lib/completionReminders';
import { useAppearanceStore, type AppearanceMode } from '../../../src/lib/appearance';
import { useLocaleStore } from '../../../src/lib/locale';
import type { SupportedLocale } from '../../../src/lib/i18n';
import { getBarberMe, getBarberBookings, getBarberEarnings } from '../../../src/lib/api';
import { occupiesTime } from '../../../src/lib/bookingActions';
import {
  BARBER_TAB_BAR_PILL_HEIGHT,
  BARBER_TAB_BAR_BOTTOM_OFFSET,
} from '../../../src/navigation/BarberTabBar';
import { formatPhone } from '../../../src/lib/phone';
import { formatAmountGrouped, formatRating } from '../../../src/lib/format';
import { isSameMonth } from '../../../src/lib/timeline';
import type { AppTheme } from '../../../src/lib/restyle';
import { tz, tzDate } from '../../../src/lib/tashkent';

function startOfMonth(d: Date) {
  return tzDate(tz.year(d), tz.month(d), 1);
}

function endOfMonth(d: Date) {
  return tzDate(tz.year(d), tz.month(d) + 1, 0);
}

function formatISODate(d: Date) {
  const yyyy = tz.year(d);
  const mm = String(tz.month(d) + 1).padStart(2, '0');
  const dd = String(tz.date(d)).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const APPEARANCE_LABEL_KEYS: Record<AppearanceMode, string> = {
  system: 'profile.appearanceSystem',
  light: 'profile.appearanceLight',
  dark: 'profile.appearanceDark',
};

const LANGUAGE_LABEL_KEYS: Record<SupportedLocale, string> = {
  uz: 'profile.languageUz',
  ru: 'profile.languageRu',
};

export default function BarberProfileScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const tabScroll = useTabScrollTop();
  const { t } = useTranslation();
  const barber = useAuthStore((s) => s.barber);
  const signOut = useAuthStore((s) => s.signOut);
  const isAuthenticated = !!useAuthStore((s) => s.token);
  const appearanceMode = useAppearanceStore((s) => s.mode);
  const locale = useLocaleStore((s) => s.locale);

  const helpSheetRef = useRef<HelpSheetRef>(null);

  const insets = useSafeAreaInsets();
  const tabBarPadding =
    BARBER_TAB_BAR_PILL_HEIGHT +
    Math.max(insets.bottom, BARBER_TAB_BAR_BOTTOM_OFFSET) +
    8;

  function onSignOut() {
    popup.confirm(t('profile.signOutConfirmTitle'), t('profile.signOutConfirmBarberBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('profile.signOut'), style: 'destructive', onPress: () => void signOutNow() },
    ]);
  }

  async function signOutNow() {
    // Best-effort — needs the still-valid JWT, so this must run before
    // signOut() clears it. A failure here shouldn't block sign-out.
    await clearPushToken('barber');
    await cancelAllCompletionReminders();
    await signOut();
  }

  const barberMeQuery = useQuery({
    queryKey: ['barber', 'me'],
    queryFn: getBarberMe,
    staleTime: 60 * 1000,
    enabled: isAuthenticated,
  });
  const bookingsQuery = useQuery({
    queryKey: ['barber', 'bookings', 'all'],
    queryFn: () => getBarberBookings(),
    staleTime: 60 * 1000,
    enabled: isAuthenticated,
  });

  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const earningsQuery = useQuery({
    queryKey: ['barber', 'earnings', formatISODate(monthStart), formatISODate(monthEnd)],
    queryFn: () => getBarberEarnings(formatISODate(monthStart), formatISODate(monthEnd)),
    staleTime: 60 * 1000,
    enabled: isAuthenticated,
  });

  // "This month" — same window as /earnings' default view, so the number
  // shown here matches what tapping through to it shows.
  const bookingsCount = (bookingsQuery.data ?? []).filter((b) => {
    const d = new Date(b.timestamp);
    // monthEnd is the last day at 00:00, so comparing against it drops that day.
    return occupiesTime(b.status) && isSameMonth(d, monthStart);
  }).length;
  const earningsTotal = earningsQuery.data?.summary.gross_total ?? 0;
  const rating = barberMeQuery.data?.barber.ratingAverage ?? 0;
  const reviewCount = barberMeQuery.data?.barber.ratingCount ?? 0;

  return (
    <ScreenLayout>
      {/* Fixed header — stays put while the content below scrolls */}
      <View style={styles.header}>
        <Text
          style={{
            fontSize: 17,
            fontWeight: '600',
            color: theme.colors.fg,
          }}
        >
          {t('tabs.profile')}
        </Text>
      </View>

      <ScrollView
        ref={tabScroll}
        contentContainerStyle={{ paddingBottom: tabBarPadding }}
        showsVerticalScrollIndicator={false}
      >
        {/* ID card */}
        <View
          style={[
            styles.idCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Avatar
            size={88}
            uri={barber?.avatar ?? undefined}
            initials={`${barber?.firstName?.[0] ?? ''}${barber?.lastName?.[0] ?? ''}`}
          />
          <Text
            style={{
              marginTop: 16,
              fontSize: 22,
              fontWeight: '700',
              color: theme.colors.fg,
              letterSpacing: -0.4,
            }}
          >
            {barber
              ? `${barber.firstName} ${barber.lastName}`
              : t('common.loading')}
          </Text>
          {barber?.phone ? (
            <Text
              style={{
                marginTop: 4,
                color: theme.colors.muted,
                fontSize: 14,
              }}
            >
              {formatPhone(barber.phone)}
            </Text>
          ) : null}

          {/* Rating row; a barber without reviews just reads that there are none yet */}
          <View style={styles.ratingRow}>
            {rating > 0 ? (
              <>
                <Icon name="star" size={16} color={theme.colors.fg} />
                <Text
                  style={{
                    marginLeft: 6,
                    fontSize: 15,
                    fontWeight: '600',
                    color: theme.colors.fg,
                  }}
                >
                  {formatRating(rating)}
                </Text>
                <Text style={{ marginLeft: 6, fontSize: 13, color: theme.colors.muted }}>
                  {t('barber.ratingReviews', { count: reviewCount })}
                </Text>
              </>
            ) : (
              <Text style={{ fontSize: 13, color: theme.colors.muted }}>{t('barber.noReviews')}</Text>
            )}
          </View>
        </View>

        {/* Stats divider */}
        <View
          style={[
            styles.statsRow,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Pressable
            style={styles.stat}
            onPress={() => router.push('/bookings-history')}
            accessibilityRole="button"
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: '700',
                color: theme.colors.fg,
                fontVariant: ['tabular-nums'],
              }}
            >
              {bookingsCount}
            </Text>
            <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }}>
              {t('bookings.title')}
            </Text>
          </Pressable>
          <View
            style={[styles.statDivider, { backgroundColor: theme.colors.border }]}
          />
          <Pressable
            style={styles.stat}
            onPress={() => router.push('/earnings')}
            accessibilityRole="button"
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: '700',
                color: theme.colors.fg,
                fontVariant: ['tabular-nums'],
              }}
            >
              {formatAmountGrouped(earningsTotal)}
            </Text>
            <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }}>
              {t('tabs.earnings')}
            </Text>
          </Pressable>
        </View>

        {/* Menu sections */}
        <SectionHeading title={t('profile.section.account')} />
        <Menu>
          <MenuRow
            icon="phone"
            label={t('barberSettings.menuTitle')}
            onPress={() => router.push('/settings')}
          />
          <MenuRow
            icon="user"
            label={t('portfolioEdit.sections.profile')}
            onPress={() => router.push({ pathname: '/portfolio-edit', params: { section: 'profile' } })}
          />
          <MenuRow
            icon="list"
            label={t('portfolioEdit.sections.services')}
            onPress={() => router.push({ pathname: '/portfolio-edit', params: { section: 'services' } })}
          />
          <MenuRow
            icon="camera"
            label={t('portfolioEdit.sections.photos')}
            onPress={() => router.push({ pathname: '/portfolio-edit', params: { section: 'photos' } })}
          />
        </Menu>

        <SectionHeading title={t('profile.section.settings')} />
        <Menu>
          <MenuRow
            icon="moon"
            label={t('profile.appearance')}
            value={t(APPEARANCE_LABEL_KEYS[appearanceMode])}
            onPress={() => router.push('/appearance')}
          />
          <MenuRow
            icon="globe"
            label={t('profile.language')}
            value={t(LANGUAGE_LABEL_KEYS[locale])}
            onPress={() => router.push('/language')}
          />
        </Menu>

        <SectionHeading title={t('profile.section.help')} />
        <Menu>
          <MenuRow
            icon="mail"
            label={t('profile.help')}
            onPress={() => helpSheetRef.current?.open()}
          />
          <Pressable
            onPress={onSignOut}
            style={[styles.menuRow, { borderTopColor: theme.colors.border }]}
            testID="barber-signout"
            accessibilityRole="button"
          >
            <View
              style={[
                styles.menuRowIc,
                {
                  backgroundColor: theme.colors.dangerSoft,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Icon name="logout" size={16} color={theme.colors.danger} />
            </View>
            <Text
              style={{
                flex: 1,
                fontWeight: '500',
                fontSize: 15,
                color: theme.colors.danger,
              }}
            >
              {t('profile.signOut')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/delete-account' as any)}
            style={[styles.menuRow, { borderTopColor: theme.colors.border }]}
            testID="barber-delete-account"
            accessibilityRole="button"
          >
            <View
              style={[
                styles.menuRowIc,
                { backgroundColor: theme.colors.dangerSoft, borderColor: 'transparent' },
              ]}
            >
              <Icon name="x" size={16} color={theme.colors.danger} />
            </View>
            <Text style={{ flex: 1, fontWeight: '500', fontSize: 15, color: theme.colors.danger }}>
              {t('profile.deleteAccount')}
            </Text>
          </Pressable>
        </Menu>
      </ScrollView>
      <HelpSheet ref={helpSheetRef} />
    </ScreenLayout>
  );
}

const SectionHeading: React.FC<{ title: string }> = ({ title }) => {
  const theme = useTheme<AppTheme>();
  return (
    <Text
      style={{
        marginTop: 16,
        marginHorizontal: 24,
        marginBottom: 8,
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.muted,
      }}
    >
      {title}
    </Text>
  );
};

const Menu: React.FC<React.PropsWithChildren> = ({ children }) => {
  const theme = useTheme<AppTheme>();
  return (
    <View
      style={[
        styles.menu,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {/* Every row draws a line above itself; the first one is hidden under the frame. */}
      <View style={{ marginTop: -StyleSheet.hairlineWidth }}>{children}</View>
    </View>
  );
};

const MenuRow: React.FC<{
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
}> = ({ icon, label, value, onPress }) => {
  const theme = useTheme<AppTheme>();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.menuRow, { borderTopColor: theme.colors.border }]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <View
        style={[
          styles.menuRowIc,
          {
            backgroundColor: theme.colors.surface2,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Icon name={icon} size={16} color={theme.colors.fg2} />
      </View>
      <Text
        style={{
          flex: 1,
          fontWeight: '500',
          fontSize: 15,
          color: theme.colors.fg,
        }}
      >
        {label}
      </Text>
      {value ? (
        <Text style={{ color: theme.colors.muted, fontSize: 13, marginRight: 6 }}>
          {value}
        </Text>
      ) : null}
      <Icon name="chevron-right" size={18} color={theme.colors.muted2} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  idCard: {
    marginHorizontal: 20,
    marginTop: 6,
    padding: 22,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },
  menu: {
    marginHorizontal: 20,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  menuRowIc: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
