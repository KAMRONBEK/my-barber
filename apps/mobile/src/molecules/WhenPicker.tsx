// A day and a start time, for the barber's own bookings and blocks. Times that
// would run into something already in the calendar are dimmed, so a clash is
// avoided here instead of reported after the fact.

import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../atoms/Text';
import { Icon } from '../atoms/Icon';
import { useCalendarData } from '../hooks/useCalendarData';
import {
  addLocalDays,
  atMinutes,
  isFree,
  isSameLocalDay,
  localDayStart,
  stepTimes,
} from '../lib/calendarDay';
import { formatDayMonth, formatTimeOfDay, formatWeekdayLong } from '../lib/format';
import { hapticSelection } from '../lib/haptics';
import type { AppTheme } from '../lib/restyle';
import { tz } from '../lib/tashkent';

const FIRST_MINUTE = 6 * 60;
const CHIP_WIDTH = 64;
const CHIP_GAP = 8;

export interface WhenPickerProps {
  value: Date;
  onChange: (value: Date) => void;
  /** How long it will take, to dim the times that do not fit. */
  minutes: number;
  /** A booking being moved does not block its own new time. */
  ignoreId?: string;
  /** Walk-ins may be written down after the fact. */
  allowPast?: boolean;
}

export const WhenPicker: React.FC<WhenPickerProps> = ({
  value,
  onChange,
  minutes,
  ignoreId,
  allowPast = false,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const { bookings } = useCalendarData(value);
  const scroller = useRef<ScrollView>(null);

  const today = localDayStart(new Date());
  const minuteOfValue = tz.hours(value) * 60 + tz.minutes(value);
  const times = useMemo(() => stepTimes(FIRST_MINUTE, 24 * 60), []);
  const dayKeyValue = `${tz.year(value)}-${tz.month(value)}-${tz.date(value)}`;

  // Bring the chosen time into view when the screen opens or the day changes.
  useEffect(() => {
    const index = Math.max(0, times.indexOf(minuteOfValue));
    const id = setTimeout(
      () => scroller.current?.scrollTo({ x: Math.max(0, index * (CHIP_WIDTH + CHIP_GAP) - 80), animated: false }),
      0,
    );
    return () => clearTimeout(id);
    // Only on a new day: picking a chip must not move the row under the finger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKeyValue]);

  function moveDay(delta: number) {
    hapticSelection();
    const next = addLocalDays(value, delta);
    onChange(atMinutes(next, minuteOfValue));
  }

  const canGoBack = allowPast || localDayStart(addLocalDays(value, -1)).getTime() >= today.getTime();

  return (
    <View>
      <View style={styles.dayRow}>
        <Pressable
          onPress={() => moveDay(-1)}
          disabled={!canGoBack}
          style={[styles.arrow, { opacity: canGoBack ? 1 : 0.3 }]}
          accessibilityRole="button"
          accessibilityLabel={t('picker.prevDay')}
          testID="when-prev-day"
        >
          <Icon name="chevron-left" size={18} color={theme.colors.fg} />
        </Pressable>
        <Text style={[styles.dayLabel, { color: theme.colors.fg }]} testID="when-day">
          {`${formatWeekdayLong(value)}, ${formatDayMonth(value)}`}
          {isSameLocalDay(value, new Date()) ? ` · ${t('calendar.today')}` : ''}
        </Text>
        <Pressable
          onPress={() => moveDay(1)}
          style={styles.arrow}
          accessibilityRole="button"
          accessibilityLabel={t('picker.nextDay')}
          testID="when-next-day"
        >
          <Icon name="chevron-right" size={18} color={theme.colors.fg} />
        </Pressable>
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        // With the keyboard open, a tap on a time must pick it, not just close
        // the keyboard (every nested scroll view needs this, not only the outer).
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {times.map((minute) => {
          const at = atMinutes(value, minute);
          const busy = !isFree(bookings, at.getTime(), minutes, ignoreId);
          const past = !allowPast && at.getTime() < Date.now();
          const disabled = busy || past;
          const selected = minute === minuteOfValue;
          return (
            <Pressable
              key={minute}
              disabled={disabled}
              onPress={() => {
                hapticSelection();
                onChange(at);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                  borderColor: selected ? theme.colors.accent : theme.colors.border,
                  opacity: disabled && !selected ? 0.45 : 1,
                },
              ]}
              testID={`when-time-${formatTimeOfDay(at)}`}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  fontVariant: ['tabular-nums'],
                  color: selected ? theme.colors.onAccent : theme.colors.fg,
                  textDecorationLine: busy && !selected ? 'line-through' : 'none',
                }}
              >
                {formatTimeOfDay(at)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLabel: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  chips: { gap: CHIP_GAP, paddingRight: 20 },
  chip: {
    width: CHIP_WIDTH,
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
