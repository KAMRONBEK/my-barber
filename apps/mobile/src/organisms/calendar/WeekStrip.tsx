// The week strip: swipe sideways for another week, tap a day to open it. The
// dots come from the bookings of every day shown, not only the open one.

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../../atoms/Text';
import {
  addLocalDays,
  dayKey,
  dotsFor,
  isSameLocalDay,
  localDayStart,
  weekStart,
  type DayCounts,
} from '../../lib/calendarDay';
import type { AppTheme } from '../../lib/restyle';
import { tz } from '../../lib/tashkent';

const WEEKS_EACH_WAY = 52;
const TOTAL_WEEKS = WEEKS_EACH_WAY * 2 + 1;
const SIDE_PADDING = 20;

export interface WeekStripProps {
  selected: Date;
  onSelect: (day: Date) => void;
  counts: Map<string, DayCounts>;
  /** Today, so the strip can mark it and dim the days before. */
  today: Date;
  /** Weekdays the barber does not work (0 is Sunday). */
  daysOff?: number[];
}

interface DayCellProps {
  date: Date;
  selected: boolean;
  isToday: boolean;
  isPast: boolean;
  counts: DayCounts | undefined;
  dayOff: boolean;
  onPress: (date: Date) => void;
}

const DayCell = React.memo(function DayCell({ date, selected, isToday, isPast, counts, dayOff, onPress }: DayCellProps) {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const dots = dotsFor(counts);
  const dotColor = selected
    ? theme.colors.onAccent
    : counts && counts.pending > 0
      ? theme.colors.warning
      : theme.colors.accent;

  return (
    <Pressable
      onPress={() => onPress(date)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.cell,
        {
          borderColor: isToday && !selected ? theme.colors.accent : theme.colors.border,
          backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
          opacity: (isPast || dayOff) && !selected ? 0.5 : 1,
        },
      ]}
      testID={`week-day-${dayKey(date)}`}
    >
      <Text
        style={{
          fontSize: 11,
          fontWeight: '500',
          color: selected ? theme.colors.onAccent : theme.colors.muted,
          textTransform: 'uppercase',
        }}
      >
        {t(`weekday.short.${tz.day(date)}`)}
      </Text>
      <Text
        style={{
          marginTop: 4,
          fontSize: 18,
          fontWeight: '700',
          color: selected ? theme.colors.onAccent : theme.colors.fg,
          fontVariant: ['tabular-nums'],
        }}
      >
        {tz.date(date)}
      </Text>
      <View style={styles.dots}>
        {dots > 0
          ? Array.from({ length: dots }).map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: dotColor }]} />
            ))
          : counts && counts.blocks > 0 ? (
              <View style={[styles.dash, { backgroundColor: selected ? theme.colors.onAccent : theme.colors.muted2 }]} />
            ) : null}
      </View>
    </Pressable>
  );
});

export const WeekStrip: React.FC<WeekStripProps> = ({ selected, onSelect, counts, today, daysOff = [] }) => {
  const { width } = useWindowDimensions();
  const pageWidth = width - SIDE_PADDING * 2;
  const listRef = useRef<FlatList<Date>>(null);

  const anchor = useMemo(() => weekStart(today), [dayKey(today)]); // eslint-disable-line react-hooks/exhaustive-deps
  const weeks = useMemo(
    () => Array.from({ length: TOTAL_WEEKS }, (_, i) => addLocalDays(anchor, (i - WEEKS_EACH_WAY) * 7)),
    [anchor],
  );

  const indexOf = useCallback(
    (date: Date) => {
      const diff = Math.round((weekStart(date).getTime() - anchor.getTime()) / (7 * 86_400_000));
      return Math.max(0, Math.min(TOTAL_WEEKS - 1, WEEKS_EACH_WAY + diff));
    },
    [anchor],
  );

  // The week on screen. A swipe sets it before choosing the day, so the effect
  // below only scrolls when the day was chosen from somewhere else.
  const shown = useRef(WEEKS_EACH_WAY);
  useEffect(() => {
    const target = indexOf(selected);
    if (target === shown.current) return;
    shown.current = target;
    listRef.current?.scrollToIndex({ index: target, animated: true });
  }, [selected, indexOf]);

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      if (index < 0 || index >= TOTAL_WEEKS || index === shown.current) return;
      shown.current = index;
      // Keep the weekday: Wednesday stays Wednesday in the next week.
      const weekday = tz.day(selected) === 0 ? 6 : tz.day(selected) - 1;
      onSelect(addLocalDays(weeks[index]!, weekday));
    },
    [pageWidth, selected, weeks, onSelect],
  );

  const todayStart = localDayStart(today);
  const renderWeek = useCallback(
    ({ item: start }: { item: Date }) => (
      <View style={{ width: pageWidth, flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const date = addLocalDays(start, i);
          return (
            <DayCell
              key={dayKey(date)}
              date={date}
              selected={isSameLocalDay(date, selected)}
              isToday={isSameLocalDay(date, today)}
              isPast={date < todayStart}
              counts={counts.get(dayKey(date))}
              dayOff={daysOff.includes(tz.day(date))}
              onPress={onSelect}
            />
          );
        })}
      </View>
    ),
    [pageWidth, selected, today, todayStart, counts, daysOff, onSelect],
  );

  return (
    <FlatList
      ref={listRef}
      data={weeks}
      horizontal
      pagingEnabled
      disableIntervalMomentum
      showsHorizontalScrollIndicator={false}
      initialScrollIndex={WEEKS_EACH_WAY}
      getItemLayout={(_, index) => ({ length: pageWidth, offset: pageWidth * index, index })}
      keyExtractor={(_, index) => `week-${index}`}
      renderItem={renderWeek}
      extraData={`${dayKey(selected)}|${counts.size}|${daysOff.join()}`}
      onMomentumScrollEnd={onScrollEnd}
      windowSize={5}
      initialNumToRender={3}
    />
  );
};

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    aspectRatio: 1 / 1.15,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  dots: { position: 'absolute', bottom: 6, flexDirection: 'row', gap: 3, height: 4 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  dash: { width: 10, height: 2, borderRadius: 1, marginTop: 1 },
});
