// One day of the barber's calendar: its heading, the summary line and the list
// or hour grid. The calendar draws this for the open day and its neighbours, so
// a swipe shows the next day already in place.

import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../../atoms/Text';
import { Button } from '../../atoms/Button';
import {
  atMinutes,
  buildAgenda,
  dayBookings,
  firstFreeStart,
  isSameLocalDay,
  nextUp as findNextUp,
  suggestedStart,
  summarize,
  viewWindow,
  type CalendarBooking,
  type DayWindow,
} from '../../lib/calendarDay';
import {
  formatAmountGrouped,
  formatDayMonth,
  formatDurationMinutes,
  formatWeekdayLong,
} from '../../lib/format';
import type { AppTheme } from '../../lib/restyle';
import { AgendaList } from './AgendaList';
import { NextUpCard } from './NextUpCard';
import { DayGrid, gridOffset } from './DayGrid';
import { tz } from '../../lib/tashkent';

const SIDE = 20;

export interface DayPageProps {
  day: Date;
  /** The open day: only it owns the list that a second tap on the tab scrolls to the top. */
  active: boolean;
  scrollRef: React.RefObject<ScrollView | null>;
  view: 'list' | 'grid';
  bookings: ReadonlyArray<CalendarBooking>;
  loading: boolean;
  error: boolean;
  refetch: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  window: DayWindow;
  daysOff: number[] | undefined;
  now: number;
  today: Date;
  bottomPadding: number;
  onOpenBooking: (b: CalendarBooking) => void;
  onOffer: (start: Date, mode?: 'client' | 'block') => void;
  onGoToday: () => void;
}

export const DayPage: React.FC<DayPageProps> = ({
  day,
  active,
  scrollRef,
  view,
  bookings,
  loading,
  error,
  refetch,
  refreshing,
  onRefresh,
  window,
  daysOff,
  now,
  today,
  bottomPadding,
  onOpenBooking,
  onOffer,
  onGoToday,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const ownRef = useRef<ScrollView>(null);
  const listRef = active ? scrollRef : ownRef;

  const dayIsOff = !!daysOff?.includes(tz.day(day));
  const dayItems = useMemo(() => dayBookings([...bookings], day), [bookings, day]);
  const agenda = useMemo(
    () => buildAgenda({ bookings: [...bookings], day, window, now, dayOff: dayIsOff }),
    [bookings, day, window, now, dayIsOff],
  );
  const summary = useMemo(() => summarize(agenda), [agenda]);
  const upNext = useMemo(() => findNextUp(agenda, now), [agenda, now]);
  const newStart = useMemo(
    () => firstFreeStart(agenda, day) ?? suggestedStart(day, window, now),
    [agenda, day, window, now],
  );
  const gridView = useMemo(() => viewWindow(window, dayItems, day), [window, dayItems, day]);
  const isToday = isSameLocalDay(day, today);
  const freeLabel = summary.freeMinutes > 0 ? formatDurationMinutes(summary.freeMinutes) : null;

  // Where the hour grid starts inside the scrolled content.
  const innerY = useRef(0);
  const wrapY = useRef(0);

  // A day opens its grid at the first visit; today's grid opens at the current time.
  // Each page does this for itself, out of sight, so a swipe never ends in a jump.
  const key = tz.year(day) * 10_000 + tz.month(day) * 100 + tz.date(day);
  const loaded = !loading;
  useEffect(() => {
    if (view !== 'grid' || !loaded) return;
    const target = isToday
      ? Math.max(gridView.open, (now - atMinutes(day, 0).getTime()) / 60_000 - 60)
      : dayItems.length > 0
        ? (new Date(dayItems[0]!.timestamp).getTime() - atMinutes(day, 0).getTime()) / 60_000 - 30
        : gridView.open;
    // At the first hour the hint above the grid stays in view instead of peeking
    // half-cut under the summary line.
    const inGrid = gridOffset(target, gridView);
    const id = setTimeout(
      () =>
        listRef.current?.scrollTo({
          y: inGrid <= 16 ? 0 : Math.max(0, innerY.current + wrapY.current + inGrid - 8),
          animated: false,
        }),
      60,
    );
    return () => clearTimeout(id);
    // Only when the day, the view or the first data changes, not on each refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, view, loaded]);

  return (
    <View style={styles.page}>
      <View style={styles.dayHead}>
        <Text style={{ fontSize: 17, fontWeight: '600', color: theme.colors.fg }}>
          {`${formatWeekdayLong(day)}, ${formatDayMonth(day)}`}
        </Text>
        {!isToday ? (
          <Pressable
            onPress={onGoToday}
            hitSlop={10}
            accessibilityRole="button"
            style={[styles.todayLink, { borderColor: theme.colors.border }]}
            testID="calendar-today"
          >
            <View style={[styles.todayDot, { backgroundColor: theme.colors.accent }]} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.fg }}>
              {t('calendar.today')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {!loading && !error ? (
        <View style={styles.summaryRow} testID={active ? 'calendar-summary' : undefined}>
          <Text style={[styles.summaryText, { color: theme.colors.fg }]}>
            {t('calendar.visitsCount', { count: summary.visits })}
          </Text>
          {dayIsOff ? (
            <Text
              style={[styles.summaryText, { color: theme.colors.muted }]}
              testID={active ? 'calendar-day-off' : undefined}
            >
              {t('calendar.dayOff')}
            </Text>
          ) : freeLabel ? (
            <Text style={[styles.summaryText, { color: theme.colors.muted }]}>
              {t('calendar.freeLeft', { time: freeLabel })}
            </Text>
          ) : null}
          {summary.income > 0 ? (
            <Text style={[styles.summaryText, { color: theme.colors.success }]}>
              {t('calendar.incomeToday', {
                amount: `${formatAmountGrouped(summary.income)} ${t('common.sum')}`,
              })}
            </Text>
          ) : null}
          {summary.pending > 0 ? (
            <Text style={[styles.summaryText, { color: theme.colors.warning }]}>
              {t('calendar.waiting', { count: summary.pending })}
            </Text>
          ) : null}
        </View>
      ) : null}

      <ScrollView
        // A swipe between days is not also read as a scroll (iOS locks the first axis).
        directionalLockEnabled
        ref={listRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.accent}
            colors={[theme.colors.accent]}
          />
        }
      >
        <View style={{ paddingHorizontal: SIDE, paddingTop: 8 }}>
          {loading ? (
            <View style={{ gap: 10 }} testID={active ? 'calendar-loading' : undefined}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[styles.skeleton, { backgroundColor: theme.colors.surface2 }]}
                />
              ))}
            </View>
          ) : error ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
              testID={active ? 'calendar-error' : undefined}
            >
              <Text
                style={{
                  color: theme.colors.fg,
                  fontWeight: '600',
                  textAlign: 'center',
                  marginBottom: 12,
                }}
              >
                {t('calendar.loadError')}
              </Text>
              <Button
                label={t('common.retry')}
                variant="secondary"
                onPress={() => void refetch()}
              />
            </View>
          ) : (
            <Animated.View key={view} entering={FadeIn.duration(180)}>
              {view === 'list' ? (
                <>
                  {isToday && upNext ? (
                    <NextUpCard
                      item={upNext}
                      now={now}
                      onOpen={() => onOpenBooking(upNext.booking)}
                    />
                  ) : null}
                  <AgendaList
                    items={agenda}
                    day={day}
                    dayOff={dayIsOff}
                    now={now}
                    onOpen={onOpenBooking}
                    onFree={(start) => onOffer(new Date(start))}
                    onAddWalkIn={() => onOffer(newStart)}
                    onAddBlock={() => onOffer(newStart, 'block')}
                  />
                </>
              ) : (
                <View
                  onLayout={(e) => {
                    innerY.current = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={{ fontSize: 12, color: theme.colors.muted, marginBottom: 12 }}>
                    {t('calendar.gridHint')}
                  </Text>
                  <View
                    onLayout={(e) => {
                      wrapY.current = e.nativeEvent.layout.y;
                    }}
                  >
                    <DayGrid
                      day={day}
                      view={gridView}
                      bookings={dayItems}
                      now={now}
                      onOpen={onOpenBooking}
                      onHoldEmpty={(minutes) => onOffer(atMinutes(day, minutes))}
                    />
                  </View>
                </View>
              )}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1 },
  todayLink: {
    height: 30,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDot: { width: 6, height: 6, borderRadius: 3 },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIDE,
    paddingTop: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 2,
    paddingHorizontal: SIDE,
    paddingTop: 6,
  },
  summaryText: { fontSize: 12, fontWeight: '600' },
  skeleton: { height: 64, borderRadius: 10 },
  errorBox: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 20, marginTop: 8 },
});
