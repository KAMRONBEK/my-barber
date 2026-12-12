// The barber's calendar. A day is shown either as a list of visits and free
// windows or as an hour grid; the week strip and month sheet move between days.
// Press a free window (or hold an empty place in the grid) to add a client who
// came without the app, or to keep the time for yourself.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useScrollToTop } from '@react-navigation/native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Text } from '../../../src/atoms/Text';
import { Icon } from '../../../src/atoms/Icon';
import { ScreenLayout } from '../../../src/templates/ScreenLayout';
import { getBarberMe, getUnreadNotificationCount } from '../../../src/lib/api';
import { useCalendarData } from '../../../src/hooks/useCalendarData';
import {
  buildAgenda,
  countsByDay,
  dayNumber,
  firstFreeStart,
  fromDayNumber,
  openingWindow,
  suggestedStart,
  type CalendarBooking,
} from '../../../src/lib/calendarDay';
import { startParam } from '../../../src/lib/calendarForm';
import { useCalendarViewStore } from '../../../src/lib/calendarView';
import { formatMonthYear } from '../../../src/lib/format';
import { hapticSelection, hapticToggle } from '../../../src/lib/haptics';
import { BARBER_TAB_BAR_BOTTOM_OFFSET, BARBER_TAB_BAR_PILL_HEIGHT } from '../../../src/navigation/BarberTabBar';
import type { AppTheme } from '../../../src/lib/restyle';
import { WeekStrip } from '../../../src/organisms/calendar/WeekStrip';
import { DayPage } from '../../../src/organisms/calendar/DayPage';
import { BookingSheet } from '../../../src/organisms/calendar/BookingSheet';
import { MonthSheet } from '../../../src/organisms/calendar/MonthSheet';
import { Pager } from '../../../src/molecules/Pager';
import { tz } from '../../../src/lib/tashkent';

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
  const counts = useMemo(() => countsByDay(bookings), [bookings]);
  const opened = useMemo(() => bookings.find((b) => b.bookingId === openId) ?? null, [bookings, openId]);

  // Where the "add" button in the header starts a new visit: the open day's first free place.
  const newStart = useMemo(() => {
    const dayOff = !!daysOff?.includes(tz.day(selected));
    const agenda = buildAgenda({ bookings, day: selected, window, now, dayOff });
    return firstFreeStart(agenda, selected) ?? suggestedStart(selected, window, now);
  }, [bookings, selected, window, now, daysOff]);

  const bottomPadding =
    BARBER_TAB_BAR_PILL_HEIGHT + Math.max(insets.bottom, BARBER_TAB_BAR_BOTTOM_OFFSET) + 8;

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

  const goToday = useCallback(() => {
    hapticSelection();
    setSelected(new Date());
  }, []);

  const openDay = dayNumber(selected);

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

      {/* The days stay put; each day's heading and content move with a swipe. */}
      <View style={{ paddingHorizontal: SIDE, paddingBottom: 6 }}>
        <WeekStrip selected={selected} onSelect={setSelected} counts={counts} today={today} daysOff={daysOff} />
      </View>

      <Pager
        index={openDay}
        onIndexChange={(n) => setSelected(fromDayNumber(n))}
        preload
        testID="calendar-pager"
        renderPage={(n) => (
          <DayPage
            day={fromDayNumber(n)}
            active={n === openDay}
            scrollRef={scrollRef}
            view={view}
            bookings={bookings}
            loading={loading}
            error={error}
            refetch={() => void refetch()}
            refreshing={refreshing}
            onRefresh={onRefresh}
            window={window}
            daysOff={daysOff}
            now={now}
            today={today}
            bottomPadding={bottomPadding}
            onOpenBooking={openBooking}
            onOffer={offerAt}
            onGoToday={goToday}
          />
        )}
      />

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
  toggle: { flexDirection: 'row', borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  toggleItem: { width: 36, height: 34, alignItems: 'center', justifyContent: 'center' },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4 },
});
