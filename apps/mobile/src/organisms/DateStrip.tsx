// Horizontally-scrolling date strip used on the booking screen. Renders the
// next N days (default 7) starting from `startDate`.

import React, { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { DayChip } from '../molecules/DayChip';
import { addDays, startOfDay } from '../lib/format';

export const DATE_STRIP_DAYS = 7;

export interface DateStripProps {
  startDate: Date;
  days?: number;
  selected: Date;
  onSelect: (date: Date) => void;
  /** Days that cannot be picked, e.g. the barber's day off. */
  isDisabled?: (date: Date) => boolean;
  /** Written under a day that cannot be picked. */
  disabledCaption?: string;
}

export const DateStrip: React.FC<DateStripProps> = ({
  startDate,
  days = DATE_STRIP_DAYS,
  selected,
  onSelect,
  isDisabled,
  disabledCaption,
}) => {
  const dates = useMemo(() => {
    const base = startOfDay(startDate);
    return Array.from({ length: days }, (_, i) => addDays(base, i));
  }, [startDate, days]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {dates.map((d) => (
        <DayChip
          key={d.toISOString()}
          date={d}
          selected={
            d.getFullYear() === selected.getFullYear() &&
            d.getMonth() === selected.getMonth() &&
            d.getDate() === selected.getDate()
          }
          disabled={isDisabled?.(d)}
          caption={isDisabled?.(d) ? disabledCaption : undefined}
          onPress={onSelect}
        />
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
});
