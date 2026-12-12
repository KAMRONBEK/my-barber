// Home-screen card with the next booking. When nothing is booked it invites
// the client to find a barber instead.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { Text } from '../atoms/Text';
import { Icon } from '../atoms/Icon';
import { Skeleton } from '../atoms/Skeleton';
import type { AppTheme } from '../lib/restyle';
import {
  formatTimeOfDay,
  formatWeekdayLong,
  formatDayMonth,
} from '../lib/format';
import { tz } from '../lib/tashkent';

export interface UpcomingBannerProps {
  bookingTimestamp?: string | null;
  serviceLabel?: string | null;
  subtitle?: string | null;
  /** When true the banner renders nothing — avoids misleading "no bookings"
   *  state when the real cause is a network or auth error. */
  isError?: boolean;
  /** While true nothing is claimed about bookings yet. */
  isLoading?: boolean;
  onPress?: () => void;
  /** Shown only while the client may still move the booking. */
  onReschedule?: () => void;
}

export const UpcomingBanner: React.FC<UpcomingBannerProps> = ({
  bookingTimestamp,
  serviceLabel,
  subtitle,
  isError,
  isLoading,
  onPress,
  onReschedule,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();

  // On error: render nothing so the user isn't misled by "no bookings" text.
  if (isError) return null;

  if (isLoading) {
    return (
      <View
        style={[
          styles.empty,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
        testID="upcoming-loading"
      >
        {/* As tall as the two lines of text that replace them */}
        <Skeleton style={{ width: '55%', height: 17 }} />
        <Skeleton style={{ width: '35%', height: 15, marginTop: 8 }} />
      </View>
    );
  }

  if (!bookingTimestamp) {
    return (
      <Pressable
        key="empty"
        onPress={onPress}
        style={[
          styles.empty,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
        accessibilityRole="button"
      >
        <Text style={{ color: theme.colors.fg, fontSize: 15, fontWeight: '600' }}>
          {t('home.noUpcoming')}
        </Text>
        <Text style={{ marginTop: 6, color: theme.colors.muted, fontSize: 13 }}>
          {t('home.browse')}
        </Text>
      </Pressable>
    );
  }

  const dt = new Date(bookingTimestamp);
  const weekday = formatWeekdayLong(dt);
  const day = formatDayMonth(dt);
  const time = formatTimeOfDay(dt);
  const isToday = isSameLocalDay(dt, new Date());

  return (
    // Its own key: Android left the card blank when it reused the empty state's view.
    <Pressable
      key="upcoming"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={t('home.viewBooking')}
    >
      <View style={styles.topRow}>
        <Text style={{ color: theme.colors.muted, fontSize: 13, fontWeight: '500' }}>
          {t('home.upcomingEyebrow')}
        </Text>
        {onReschedule ? (
          <Pressable
            onPress={onReschedule}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('clientReschedule.action')}
            style={[
              styles.moveButton,
              { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border },
            ]}
            testID="upcoming-move"
          >
            <Text style={{ color: theme.colors.fg, fontSize: 13, fontWeight: '600' }}>
              {t('clientReschedule.action')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: theme.colors.fg, fontSize: 20, fontWeight: '600', letterSpacing: -0.3 }}>
            {isToday ? `${t('home.today')}, ${time}` : `${weekday}, ${day}, ${time}`}
          </Text>
          <Text
            style={{ marginTop: 4, color: theme.colors.fg2, fontSize: 15 }}
            numberOfLines={1}
          >
            {serviceLabel ?? ''}
          </Text>
          {subtitle ? (
            <Text
              style={{ marginTop: 2, color: theme.colors.muted, fontSize: 13 }}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Icon name="chevron-right" size={18} color={theme.colors.muted2} />
      </View>
    </Pressable>
  );
};

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    tz.year(a) === tz.year(b) &&
    tz.month(a) === tz.month(b) &&
    tz.date(a) === tz.date(b)
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  empty: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  moveButton: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
