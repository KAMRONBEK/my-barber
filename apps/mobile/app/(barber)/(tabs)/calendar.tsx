// The barber's calendar. A day is shown either as a list of visits and free
// windows or as an hour grid; the week strip and month sheet move between days.
// Press a free window (or hold an empty place in the grid) to add a client who
// came without the app, or to keep the time for yourself.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useScrollToTop } from '@react-navigation/native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Text } from '../../../src/atoms/Text';
import { Icon } from '../../../src/atoms/Icon';
import { Button } from '../../../src/atoms/Button';
import { ScreenLayout } from '../../../src/templates/ScreenLayout';
import { getBarberMe, getUnreadNotificationCount } from '../../../src/lib/api';
import { useCalendarData } from '../../../src/hooks/useCalendarData';
import {
  addLocalDays,
  atMinutes,
  buildAgenda,
  countsByDay,
  dayBookings,
  firstFreeStart,
  isSameLocalDay,
  nextUp as findNextUp,
  openingWindow,
  suggestedStart,
  summarize,
  viewWindow,
  type CalendarBooking,
} from '../../../src/lib/calendarDay';
import { startParam } from '../../../src/lib/calendarForm';
import { useCalendarViewStore } from '../../../src/lib/calendarView';
import {
  formatAmountGrouped,
  formatDayMonth,
  formatDurationMinutes,
  formatMonthYear,
  formatWeekdayLong,
} from '../../../src/lib/format';
import { hapticSelection, hapticToggle } from '../../../src/lib/haptics';
import { BARBER_TAB_BAR_BOTTOM_OFFSET, BARBER_TAB_BAR_PILL_HEIGHT } from '../../../src/navigation/BarberTabBar';
import type { AppTheme } from '../../../src/lib/restyle';
import { WeekStrip } from '../../../src/organisms/calendar/WeekStrip';
import { AgendaList } from '../../../src/organisms/calendar/AgendaList';
import { NextUpCard } from '../../../src/organisms/calendar/NextUpCard';
import { DayGrid, gridOffset } from '../../../src/organisms/calendar/DayGrid';
import { BookingSheet } from '../../../src/organisms/calendar/BookingSheet';
import { MonthSheet } from '../../../src/organisms/calendar/MonthSheet';
import { StepSwipe } from '../../../src/molecules/StepSwipe';
import Animated, { FadeIn } from 'react-native-reanimated';

type Sheet = React.RefObject<React.ElementRef<typeof BottomSheetModal> | null>;

export default function BarberCalendarScreen() {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [selected, setSelected] = useState(() => new Date());
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const view = useCalendarViewStore((s) => s.view);
  const setView = useCalendarViewStore((s) => s.setView);

  const bookingSheet: Sheet = useRef<React.ElementRef<typeof BottomSheetModal>>(null);
  const monthSheet: Sheet = useRef<React.ElementRef<typeof BottomSheetModal>>(null);
  const scrollRef = useRef<ScrollView>(null);
  useScrollToTop(scrollRef);
  // Where the hour grid starts inside the scrolled content.
  const innerY = useRef(0);
  const wrapY = useRef(0);
  const gridY = { get current() { return innerY.current + wrapY.current; } };

  const unread = useQuery({ queryKey: ['notifications-unread-count'], queryFn: getUnreadNotificationCount, staleTime: 15_000 });
  const me = useQuery({ queryKey: ['barber', 'me'], queryFn: getBarberMe, staleTime: 30_000 });
  const { bookings, loading, error, refetch } = useCalendarData(selected);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const today = useMemo(() => new Date(now), [Math.floor(now / 60_000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const window = useMemo(() => openingWindow(me.data?.barber?.workingHours), [me.data?.barber?.workingHours]);
  const daysOff = me.data?.barber?.daysOff;
  const dayIsOff = !!daysOff?.includes(selected.getDay());
  const counts = useMemo(() => countsByDay(bookings), [bookings]);
  const dayItems = useMemo(() => dayBookings(bookings, selected), [bookings, selected]);
  const agenda = useMemo(() => buildAgenda({ bookings, day: selected, window, now, dayOff: dayIsOff }), [bookings, selected, window, now, dayIsOff]);
  const summary = useMemo(() => summarize(agenda), [agenda]);
  const upNext = useMemo(() => findNextUp(agenda, now), [agenda, now]);
  const newStart = useMemo(() => firstFreeStart(agenda, selected) ?? suggestedStart(selected, window, now), [agenda, selected, window, now]);
  const gridView = useMemo(() => viewWindow(window, dayItems, selected), [window, dayItems, selected]);
  const opened = useMemo(() => bookings.find((b) => b.bookingId === openId) ?? null, [bookings, openId]);
  const isToday = isSameLocalDay(selected, today);

  const tabBarPadding =
    BARBER_TAB_BAR_PILL_HEIGHT + Math.max(insets.bottom, BARBER_TAB_BAR_BOTTOM_OFFSET) + 8;

  // A new day opens at its first visit; today's grid opens at the current time.
  const day = selected.getFullYear() * 10_000 + selected.getMonth() * 100 + selected.getDate();
  const loaded = !loading;
  useEffect(() => {
    if (view !== 'grid' || !loaded) return;
    const target = isToday
      ? Math.max(gridView.open, (now - atMinutes(selected, 0).getTime()) / 60_000 - 60)
      : dayItems.length > 0
        ? (new Date(dayItems[0]!.timestamp).getTime() - atMinutes(selected, 0).getTime()) / 60_000 - 30
        : gridView.open;
    const id = setTimeout(
      () => scrollRef.current?.scrollTo({ y: Math.max(0, gridY.current + gridOffset(target, gridView) - 8), animated: false }),
      60,
    );
    return () => clearTimeout(id);
    // Only when the day, the view or the first data changes, not on each refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, view, loaded]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    hapticToggle();
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const openBooking = useCallback((b: CalendarBooking) => {
    setOpenId(b.bookingId);
    bookingSheet.current?.present();
  }, []);

  /** Opens the form for the place that was chosen. */
  const offerAt = useCallback(
    (start: Date, mode: 'client' | 'block' = 'client') => {
      router.push({ pathname: '/(barber)/new-entry', params: { ts: startParam(start), mode } } as never);
    },
    [router],
  );

  const goToday = () => {
    hapticSelection();
    setSelected(new Date());
  };

  const freeLabel = summary.freeMinutes > 0 ? formatDurationMinutes(summary.freeMinutes) : null;

  return (
    <ScreenLayout>
      <View style={styles.header}>
        <Pressable
          onPress={() => monthSheet.current?.present()}
          hitSlop={{ top: 8, bottom: 8, right: 12 }}
          style={styles.monthButton}
          accessibilityRole="button"
          accessibilityLabel={t('calendar.pickDay')}
          testID="calendar-month"
        >
          <Text style={{ fontSize: 22, fontWeight: '700', color: theme.colors.fg, letterSpacing: -0.4 }}>
            {formatMonthYear(selected)}
          </Text>
          <Icon name="chevron-down" size={18} color={theme.colors.muted} />
        </Pressable>

        <View style={styles.headerActions}>
          <View style={[styles.toggle, { borderColor: theme.colors.border }]} testID="calendar-view-toggle">
            {([['list', 'list'], ['grid', 'calendar']] as const).map(([v, icon]) => (
              <Pressable
                key={v}
                onPress={() => {
                  hapticSelection();
                  setView(v);
                }}
                hitSlop={{ top: 6, bottom: 6, left: v === 'list' ? 6 : 0, right: v === 'grid' ? 6 : 0 }}
                accessibilityRole="button"
                accessibilityLabel={t(v === 'list' ? 'calendar.listView' : 'calendar.gridView')}
                accessibilityState={{ selected: view === v }}
                style={[styles.toggleItem, { backgroundColor: view === v ? theme.colors.fg : 'transparent' }]}
                testID={`calendar-view-${v}`}
              >
                <Icon name={icon} size={16} color={view === v ? theme.colors.bg : theme.colors.muted} />
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => router.push('/notifications')}
            hitSlop={8}
            style={[styles.iconButton, { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={t('home.notifications')}
          >
            <Icon name="bell" size={18} color={theme.colors.fg} />
            {(unread.data ?? 0) > 0 ? <View style={[styles.notifDot, { backgroundColor: theme.colors.accent }]} /> : null}
          </Pressable>
          <Pressable
            onPress={() => offerAt(newStart)}
            hitSlop={8}
            style={[styles.iconButton, { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent }]}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.add')}
            testID="calendar-add"
          >
            <Icon name="plus" size={20} color={theme.colors.onAccent} />
          </Pressable>
        </View>
      </View>

      {/* The days and the open day's heading stay put; only the day's content scrolls under them. */}
      <View style={{ paddingHorizontal: SIDE, paddingBottom: 6 }}>
        <WeekStrip selected={selected} onSelect={setSelected} counts={counts} today={today} daysOff={daysOff} />
      </View>

      <StepSwipe stepKey={String(day)} onStep={(delta) => setSelected((prev) => addLocalDays(prev, delta))}>
        <View style={styles.dayHead}>
          <Text style={{ fontSize: 17, fontWeight: '600', color: theme.colors.fg }}>
            {`${formatWeekdayLong(selected)}, ${formatDayMonth(selected)}`}
          </Text>
          {!isToday ? (
            <Pressable
              onPress={goToday}
              hitSlop={10}
              accessibilityRole="button"
              style={[styles.todayLink, { borderColor: theme.colors.border }]}
              testID="calendar-today"
            >
              <View style={[styles.todayDot, { backgroundColor: theme.colors.accent }]} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.fg }}>{t('calendar.today')}</Text>
            </Pressable>
          ) : null}
        </View>

        {!loading && !error ? (
          <View style={styles.summaryRow} testID="calendar-summary">
            <Text style={[styles.summaryText, { color: theme.colors.fg }]}>{t('calendar.visitsCount', { count: summary.visits })}</Text>
            {dayIsOff ? (
              <Text style={[styles.summaryText, { color: theme.colors.muted }]} testID="calendar-day-off">
                {t('calendar.dayOff')}
              </Text>
            ) : freeLabel ? (
              <Text style={[styles.summaryText, { color: theme.colors.muted }]}>{t('calendar.freeLeft', { time: freeLabel })}</Text>
            ) : null}
            {summary.income > 0 ? (
              <Text style={[styles.summaryText, { color: theme.colors.success }]}>
                {t('calendar.incomeToday', { amount: `${formatAmountGrouped(summary.income)} ${t('common.sum')}` })}
              </Text>
            ) : null}
            {summary.pending > 0 ? (
              <Text style={[styles.summaryText, { color: theme.colors.warning }]}>{t('calendar.waiting', { count: summary.pending })}</Text>
            ) : null}
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: tabBarPadding }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} colors={[theme.colors.accent]} />
          }
        >
          <View style={{ paddingHorizontal: SIDE, paddingTop: 8 }}>
            {loading ? (
              <View style={{ gap: 10 }} testID="calendar-loading">
                {[0, 1, 2].map((i) => (
                  <View key={i} style={[styles.skeleton, { backgroundColor: theme.colors.surface2 }]} />
                ))}
              </View>
            ) : error ? (
              <View style={[styles.errorBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]} testID="calendar-error">
                <Text style={{ color: theme.colors.fg, fontWeight: '600', textAlign: 'center', marginBottom: 12 }}>
                  {t('calendar.loadError')}
                </Text>
                <Button label={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
              </View>
            ) : (
              <Animated.View key={view} entering={FadeIn.duration(180)}>
                {view === 'list' ? (
                  <>
                    {isToday && upNext ? <NextUpCard item={upNext} now={now} onOpen={() => openBooking(upNext.booking)} /> : null}
                    <AgendaList
                      items={agenda}
                      day={selected}
                      dayOff={dayIsOff}
                      now={now}
                      onOpen={openBooking}
                      onFree={(start) => offerAt(new Date(start))}
                      onAddWalkIn={() => offerAt(newStart)}
                      onAddBlock={() => offerAt(newStart, 'block')}
                    />
                  </>
                ) : (
                  <View onLayout={(e) => { innerY.current = e.nativeEvent.layout.y; }}>
                    <Text style={{ fontSize: 12, color: theme.colors.muted, marginBottom: 12 }}>{t('calendar.gridHint')}</Text>
                    <View onLayout={(e) => { wrapY.current = e.nativeEvent.layout.y; }}>
                      <DayGrid
                        day={selected}
                        view={gridView}
                        bookings={dayItems}
                        now={now}
                        onOpen={openBooking}
                        onHoldEmpty={(minutes) => offerAt(atMinutes(selected, minutes))}
                      />
                    </View>
                  </View>
                )}
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </StepSwipe>

      <BookingSheet sheetRef={bookingSheet} booking={opened} />
      <MonthSheet sheetRef={monthSheet} selected={selected} today={today} onPick={setSelected} daysOff={daysOff} />
    </ScreenLayout>
  );
}

const SIDE = 20;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIDE,
    paddingTop: 8,
    paddingBottom: 8,
  },
  monthButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  toggle: { flexDirection: 'row', borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  toggleItem: { width: 36, height: 34, alignItems: 'center', justifyContent: 'center' },
  todayDot: { width: 6, height: 6, borderRadius: 3 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4 },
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
