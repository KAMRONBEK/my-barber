import React from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Text } from '../../src/atoms/Text';
import { Badge } from '../../src/atoms/Badge';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { getBarberBookings } from '../../src/lib/api';
import { isAgreed } from '../../src/lib/bookingActions';
import {
  BARBER_TAB_BAR_PILL_HEIGHT,
  BARBER_TAB_BAR_BOTTOM_OFFSET,
} from '../../src/navigation/BarberTabBar';
import type { AppTheme } from '../../src/lib/restyle';
import { serviceMinutes } from '../../src/lib/duration';
import {
  addDays,
  formatDayMonth,
  formatTimeOfDay,
  formatUZS,
  formatWeekdayShort,
  startOfDay,
  toDateKey,
} from '../../src/lib/format';

/** Monday 00:00 of the week `d` is in. */
function startOfWeek(d: Date) {
  return addDays(startOfDay(d), -((d.getDay() + 6) % 7));
}

function groupByDay(bookings: any[]) {
  const groups: Record<string, any[]> = {};
  bookings.forEach((b) => {
    // The local day: a UTC date would move early visits to the day before.
    const key = toDateKey(new Date(b.timestamp));
    if (!groups[key]) groups[key] = [];
    groups[key].push(b);
  });
  return groups;
}

export default function BarberPendingScreen() {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const tabBarPadding =
    BARBER_TAB_BAR_PILL_HEIGHT +
    Math.max(insets.bottom, BARBER_TAB_BAR_BOTTOM_OFFSET) +
    8;

  const bookingsQuery = useQuery({
    queryKey: ['barber-bookings'],
    queryFn: () => getBarberBookings(),
    staleTime: 30_000,
  });

  const bookings = bookingsQuery.data ?? [];
  const confirmed = bookings.filter((b) => isAgreed(b.status));
  const sorted = [...confirmed].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  const groups = groupByDay(sorted);
  const groupKeys = Object.keys(groups).sort();

  const now = new Date();
  const nextBooking = sorted.find((b) => new Date(b.timestamp) >= now);

  const weekStart = startOfWeek(new Date());
  const nextWeekStart = addDays(weekStart, 7);
  const thisWeek = sorted.filter((b) => {
    const d = new Date(b.timestamp);
    return d >= weekStart && d < nextWeekStart;
  });

  const totalHours = thisWeek.reduce((acc, b) => {
    const dur =
      serviceMinutes(b.services);
    return acc + dur / 60;
  }, 0);

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('pending.title')}
        right={
          sorted.length > 0 ? (
            <View
              style={[
                styles.pill,
                {
                  backgroundColor:
                    theme.colors.successSoft ?? 'rgba(34,197,94,0.12)',
                },
              ]}
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: theme.colors.success },
                ]}
              />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: theme.colors.success,
                }}
              >
                {t('pending.countPill', { count: sorted.length })}
              </Text>
            </View>
          ) : undefined
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarPadding }}
      >
        <Text
          style={{
            paddingHorizontal: 20,
            fontSize: 14,
            color: theme.colors.muted,
            marginTop: 4,
          }}
        >
          {t('pending.subtitle')}
        </Text>

        {/* Summary grid */}
        <View style={styles.summary}>
          <View
            style={[
              styles.summaryCell,
              styles.summaryPrimary,
              {
                backgroundColor: theme.colors.fg,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '500',
                textTransform: 'uppercase',
                letterSpacing: 0.08,
                // The card is inverted, so its text follows the background colour.
                color: theme.colors.bg,
                opacity: 0.62,
              }}
            >
              {t('pending.nextAppointment')}
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 22,
                fontWeight: '700',
                color: theme.colors.bg,
              }}
            >
              {nextBooking
                ? formatTimeOfDay(new Date(nextBooking.timestamp))
                : '--'}
            </Text>
          </View>
          <View
            style={[
              styles.summaryCell,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '500',
                textTransform: 'uppercase',
                letterSpacing: 0.08,
                color: theme.colors.muted,
              }}
            >
              {t('pending.thisWeek')}
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 22,
                fontWeight: '700',
                color: theme.colors.fg,
              }}
            >
              {thisWeek.length}
            </Text>
          </View>
          <View
            style={[
              styles.summaryCell,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '500',
                textTransform: 'uppercase',
                letterSpacing: 0.08,
                color: theme.colors.muted,
              }}
            >
              {t('pending.hours')}
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 22,
                fontWeight: '700',
                color: theme.colors.fg,
              }}
            >
              {totalHours.toFixed(1)}
            </Text>
          </View>
        </View>

        {/* Day groups */}
        {groupKeys.map((key, idx) => {
          const dayBookings = groups[key];
          const date = new Date(key + 'T00:00:00');
          const isToday = date.toDateString() === new Date().toDateString();
          const label = isToday
            ? t('pending.today')
            : `${formatWeekdayShort(date)}, ${formatDayMonth(date)}`;
          const remaining = dayBookings.filter(
            (b) => new Date(b.timestamp) >= new Date(),
          ).length;

          return (
            <View key={key} style={styles.dayGroup}>
              <View style={styles.dayHead}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    textTransform: 'uppercase',
                    letterSpacing: 0.08,
                    color: theme.colors.muted,
                  }}
                >
                  {label}
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.muted }}>
                  {t('pending.remaining', { count: remaining })}
                </Text>
              </View>
              {dayBookings.map((b) => {
                const isNext =
                  nextBooking && b.bookingId === nextBooking.bookingId;
                const clientName = `${b.clientFirstName} ${b.clientLastName}`;
                const serviceNames =
                  b.services?.map((s: any) => s.name).join(' · ') ?? '';
                const totalPrice =
                  b.services?.reduce(
                    (s: number, svc: any) => s + svc.price,
                    0,
                  ) ?? 0;
                const duration =
                  serviceMinutes(b.services);
                const d = new Date(b.timestamp);
                const timeStr = formatTimeOfDay(d);

                return (
                  <View
                    key={b.bookingId}
                    style={[
                      styles.card,
                      {
                        backgroundColor: isNext
                          ? theme.colors.accentSoft ?? 'rgba(234,179,8,0.12)'
                          : theme.colors.surface,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.timeBlock,
                        {
                          backgroundColor: isNext
                            ? theme.colors.accent
                            : theme.colors.surface2,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '700',
                          color: isNext
                            ? theme.colors.onAccent
                            : theme.colors.fg,
                        }}
                      >
                        {timeStr}
                      </Text>
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '500',
                          color: isNext
                            ? theme.colors.onAccent
                            : theme.colors.muted,
                          opacity: isNext ? 0.78 : 1,
                          marginTop: 4,
                        }}
                      >
                        {duration} {t('common.min').toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '600',
                          color: isNext
                            ? theme.colors.accent
                            : theme.colors.fg,
                        }}
                      >
                        {clientName}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color: theme.colors.muted,
                          marginTop: 2,
                        }}
                      >
                        {serviceNames}
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginTop: 8,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: '600',
                            color: theme.colors.fg,
                          }}
                        >
                          {formatUZS(totalPrice)}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}

        {sorted.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <Text style={{ fontSize: 14, color: theme.colors.muted }}>
              {t('pending.empty')}
            </Text>
          </View>
        )}
      </ScrollView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  summary: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 4,
    flexDirection: 'row',
    gap: 8,
  },
  summaryCell: {
    flex: 1,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  summaryPrimary: {
    flex: 1.4,
    borderColor: 'transparent',
  },
  dayGroup: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  card: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
  },
  timeBlock: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
