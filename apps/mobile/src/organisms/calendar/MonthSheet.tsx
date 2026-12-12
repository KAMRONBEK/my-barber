// The whole month at a glance, to jump to any day. Opens from the month title.

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { Text } from '../../atoms/Text';
import { Icon } from '../../atoms/Icon';
import { useCalendarData } from '../../hooks/useCalendarData';
import {
  addLocalDays,
  addMonthsClamped,
  countsByDay,
  dayKey,
  dotsFor,
  isSameLocalDay,
  weekStart,
} from '../../lib/calendarDay';
import { formatMonthYear } from '../../lib/format';
import { hapticSelection } from '../../lib/haptics';
import type { AppTheme } from '../../lib/restyle';
import { useSheetStyle } from './sheet';
import { tz, tzDate } from '../../lib/tashkent';

export interface MonthSheetProps {
  sheetRef: React.RefObject<React.ElementRef<typeof BottomSheetModal> | null>;
  selected: Date;
  today: Date;
  onPick: (day: Date) => void;
  /** Weekdays the barber does not work (0 is Sunday); shown dimmed. */
  daysOff?: number[];
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

export const MonthSheet: React.FC<MonthSheetProps> = ({ sheetRef, selected, today, onPick, daysOff }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const sheet = useSheetStyle();
  const [shown, setShown] = useState(() => tzDate(tz.year(selected), tz.month(selected), 1));
  const { bookings } = useCalendarData(shown);
  const counts = useMemo(() => countsByDay(bookings), [bookings]);

  const first = tzDate(tz.year(shown), tz.month(shown), 1);
  const start = weekStart(first);
  const lastOfMonth = tzDate(tz.year(shown), tz.month(shown) + 1, 0);
  const weeks = Math.ceil(((weekStart(lastOfMonth).getTime() - start.getTime()) / 86_400_000 + 7) / 7);

  function move(delta: number) {
    hapticSelection();
    setShown((s) => {
      const next = addMonthsClamped(s, delta);
      return tzDate(tz.year(next), tz.month(next), 1);
    });
  }

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      enablePanDownToClose
      onChange={(index) => {
        if (index >= 0) setShown(tzDate(tz.year(selected), tz.month(selected), 1));
      }}
      {...sheet}
    >
      <BottomSheetView style={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <View style={styles.head}>
          <Pressable onPress={() => move(-1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel={t('calendar.prevMonth')} testID="month-prev">
            <Icon name="chevron-left" size={18} color={theme.colors.fg} />
          </Pressable>
          <Text style={{ fontSize: 17, fontWeight: '700', color: theme.colors.fg }}>{formatMonthYear(shown)}</Text>
          <Pressable onPress={() => move(1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel={t('calendar.nextMonth')} testID="month-next">
            <Icon name="chevron-right" size={18} color={theme.colors.fg} />
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={[styles.weekday, { color: theme.colors.muted }]}>
              {t(`weekday.short.${d}`)}
            </Text>
          ))}
        </View>

        {Array.from({ length: weeks }, (_, w) => (
          <View key={w} style={styles.weekRow}>
            {Array.from({ length: 7 }, (_, i) => {
              const date = addLocalDays(start, w * 7 + i);
              const inMonth = tz.month(date) === tz.month(shown);
              const isSelected = isSameLocalDay(date, selected);
              const dayCounts = counts.get(dayKey(date));
              const dots = dotsFor(dayCounts);
              const dayOff = !!daysOff?.includes(tz.day(date));
              const blockOnly = dots === 0 && (dayCounts?.blocks ?? 0) > 0;
              return (
                <Pressable
                  key={dayKey(date)}
                  onPress={() => {
                    hapticSelection();
                    onPick(date);
                    sheetRef.current?.dismiss();
                  }}
                  style={[
                    styles.day,
                    {
                      opacity: dayOff && !isSelected ? 0.45 : 1,
                      backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                      borderColor: isSameLocalDay(date, today) && !isSelected ? theme.colors.accent : 'transparent',
                    },
                  ]}
                  accessibilityRole="button"
                  testID={`month-day-${dayKey(date)}`}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: isSelected ? '700' : '500',
                      color: isSelected ? theme.colors.onAccent : inMonth ? theme.colors.fg : theme.colors.muted2,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {tz.date(date)}
                  </Text>
                  <View style={styles.dots}>
                    {Array.from({ length: dots }).map((_, n) => (
                      <View
                        key={n}
                        style={[styles.dot, { backgroundColor: isSelected ? theme.colors.onAccent : theme.colors.accent }]}
                      />
                    ))}
                    {blockOnly ? (
                      <View style={[styles.dash, { backgroundColor: isSelected ? theme.colors.onAccent : theme.colors.muted2 }]} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </BottomSheetView>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '500', textTransform: 'uppercase', marginBottom: 4 },
  day: {
    flex: 1,
    height: 46,
    margin: 1,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: 2, height: 4, marginTop: 3 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  dash: { width: 10, height: 2, borderRadius: 1, marginTop: 1 },
});
