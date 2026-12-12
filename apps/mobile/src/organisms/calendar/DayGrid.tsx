// The day as an hour grid. Every visit is as tall as it is long, so a 75-minute
// visit and a 30-minute one look different. Pressing and holding an empty place
// offers to add a client or take the time.

import React from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../../atoms/Text';
import { needsOutcome } from '../../lib/completionReminders';
import {
  isBlock,
  localDayStart,
  shownMinutes,
  STEP_MINUTES,
  type CalendarBooking,
  type DayWindow,
} from '../../lib/calendarDay';
import { formatTimeOfDay } from '../../lib/format';
import { hapticToggle } from '../../lib/haptics';
import type { AppTheme } from '../../lib/restyle';
import { bookingTitle, repeatLabelKey, useToneColor } from './AgendaList';

export const GRID_HOUR_HEIGHT = 72;
const GUTTER = 44;
const MIN_BLOCK_HEIGHT = 34;

/** Where `minutes` after midnight sits inside the grid. */
export function gridOffset(minutes: number, view: DayWindow): number {
  return ((minutes - view.open) / 60) * GRID_HOUR_HEIGHT;
}

export interface DayGridProps {
  day: Date;
  view: DayWindow;
  bookings: CalendarBooking[];
  now: number;
  onOpen: (booking: CalendarBooking) => void;
  /** Minutes after midnight, snapped to the half hour. */
  onHoldEmpty: (minutes: number) => void;
}

export const DayGrid: React.FC<DayGridProps> = ({ day, view, bookings, now, onOpen, onHoldEmpty }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const tone = useToneColor();

  const dayStart = localDayStart(day).getTime();
  const height = ((view.close - view.open) / 60) * GRID_HOUR_HEIGHT;
  const hours: number[] = [];
  for (let m = Math.ceil(view.open / 60) * 60; m < view.close; m += 60) hours.push(m);

  const nowMinutes = (now - dayStart) / 60_000;
  const showNow = nowMinutes >= view.open && nowMinutes < view.close;

  function hold(event: GestureResponderEvent) {
    const minutes = view.open + (event.nativeEvent.locationY / GRID_HOUR_HEIGHT) * 60;
    hapticToggle();
    onHoldEmpty(Math.max(view.open, Math.floor(minutes / STEP_MINUTES) * STEP_MINUTES));
  }

  return (
    <View style={{ height, marginLeft: GUTTER }} testID="day-grid">
      {hours.map((m) => (
        <View key={m} style={[styles.hour, { top: gridOffset(m, view), borderTopColor: theme.colors.border }]}>
          <Text style={[styles.hourLabel, { color: theme.colors.muted }]}>
            {`${String(m / 60).padStart(2, '0')}:00`}
          </Text>
        </View>
      ))}

      <Pressable
        style={StyleSheet.absoluteFill}
        onLongPress={hold}
        delayLongPress={350}
        accessibilityLabel={t('calendar.gridHint')}
        testID="day-grid-empty"
      />

      {bookings.map((b) => {
        const start = new Date(b.timestamp).getTime();
        const minutes = (start - dayStart) / 60_000;
        const length = shownMinutes(b);
        const blockItem = isBlock(b);
        const color = blockItem ? theme.colors.muted2 : tone(b.status);
        const blockHeight = Math.max(MIN_BLOCK_HEIGHT, (length / 60) * GRID_HOUR_HEIGHT - 2);
        const repeatKey = blockItem ? repeatLabelKey(b.repeat) : null;
        const compact = blockHeight < 52;

        return (
          <Pressable
            key={b.bookingId}
            onPress={() => onOpen(b)}
            onLongPress={() => onOpen(b)}
            accessibilityRole="button"
            style={[
              styles.block,
              { top: gridOffset(minutes, view) + 1, height: blockHeight },
              blockItem
                ? { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border, borderWidth: 1, borderStyle: 'dashed' }
                : { backgroundColor: `${color}26`, borderLeftColor: color, borderLeftWidth: 3 },
            ]}
            testID={blockItem ? 'grid-block' : 'grid-visit'}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: theme.colors.fg }} numberOfLines={1}>
              {bookingTitle(b, t('calendar.blockTitle'))}
            </Text>
            {compact ? null : (
              <Text style={{ fontSize: 11, color: theme.colors.muted, marginTop: 2 }} numberOfLines={1}>
                {`${formatTimeOfDay(new Date(start))} – ${formatTimeOfDay(new Date(start + length * 60_000))}`}
                {repeatKey ? ` · ${t(repeatKey)}` : blockItem ? '' : ` · ${b.services.map((s) => s.name).join(' + ')}`}
              </Text>
            )}
            {!blockItem && !compact && needsOutcome(b, now) ? (
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.colors.accent, marginTop: 2 }}>
                {t('calendar.markOutcome')}
              </Text>
            ) : null}
          </Pressable>
        );
      })}

      {showNow ? (
        <View
          pointerEvents="none"
          style={[styles.nowLine, { top: gridOffset(nowMinutes, view), backgroundColor: theme.colors.danger }]}
          testID="grid-now"
        >
          <View style={[styles.nowDot, { backgroundColor: theme.colors.danger }]} />
          <Text style={[styles.nowLabel, { color: theme.colors.danger }]}>{formatTimeOfDay(new Date(now))}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  hour: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  hourLabel: { position: 'absolute', left: -GUTTER, top: -8, width: GUTTER - 8, fontSize: 11, fontWeight: '600', textAlign: 'right' },
  block: {
    position: 'absolute',
    left: 4,
    right: 0,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  nowLine: { position: 'absolute', left: 0, right: 0, height: 1.5, zIndex: 5 },
  nowDot: { position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4 },
  nowLabel: { position: 'absolute', right: 0, top: -15, fontSize: 11, fontWeight: '700' },
});
