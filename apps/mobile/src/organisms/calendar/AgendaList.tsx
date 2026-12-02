// The day as a list: visits, the barber's own blocked time and the free windows
// between them. A free window is a place to put someone, so it can be tapped.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../../atoms/Text';
import { Icon } from '../../atoms/Icon';
import { Button } from '../../atoms/Button';
import { needsOutcome } from '../../lib/completionReminders';
import {
  freeSlotStarts,
  isBlock,
  localDayStart,
  periodOf,
  type AgendaItem,
  type CalendarBooking,
  type DayPeriod,
} from '../../lib/calendarDay';
import {
  bookingStatusLabel,
  bookingStatusTone,
  formatDurationMinutes,
  formatTimeOfDay,
} from '../../lib/format';
import type { AppTheme } from '../../lib/restyle';

export function useToneColor() {
  const theme = useTheme<AppTheme>();
  return (status: string | undefined) =>
    ({
      success: theme.colors.success,
      danger: theme.colors.danger,
      accent: theme.colors.warning,
    })[bookingStatusTone(status ?? '')];
}

export function bookingTitle(b: CalendarBooking, fallback: string): string {
  return isBlock(b) ? b.note?.trim() || fallback : `${b.clientFirstName} ${b.clientLastName}`.trim();
}

export function repeatLabelKey(repeat: CalendarBooking['repeat']): string | null {
  switch (repeat) {
    case 'daily':
      return 'calendar.repeatsDaily';
    case 'weekdays':
      return 'calendar.repeatsWeekdays';
    case 'weekly':
      return 'calendar.repeatsWeekly';
    default:
      return null;
  }
}

export interface AgendaListProps {
  items: AgendaItem[];
  /** The open day, to read the clock times of free slots. */
  day: Date;
  /** The barber does not work this weekday. */
  dayOff?: boolean;
  now: number;
  onOpen: (booking: CalendarBooking) => void;
  /** A free window was tapped: offer to fill it from `start`. */
  onFree: (start: number) => void;
  onAddWalkIn: () => void;
  onAddBlock: () => void;
}

export const AgendaList: React.FC<AgendaListProps> = ({ items, day, dayOff, now, onOpen, onFree, onAddWalkIn, onAddBlock }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const tone = useToneColor();
  // One free window is open at a time.
  const [openGap, setOpenGap] = useState<string | null>(null);

  const hasContent = items.some((i) => i.type === 'visit' || i.type === 'block');
  if (!hasContent) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: theme.colors.fg, textAlign: 'center' }}>
          {t(dayOff ? 'calendar.dayOffTitle' : 'calendar.emptyTitle')}
        </Text>
        <Text style={{ fontSize: 13, color: theme.colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 16 }}>
          {t(dayOff ? 'calendar.dayOffBody' : 'calendar.emptyBody')}
        </Text>
        <View style={{ gap: 10 }}>
          <Button fullWidth label={t('calendar.walkIn')} onPress={onAddWalkIn} testID="empty-day-walk-in" />
          <Button fullWidth variant="secondary" label={t('calendar.block')} onPress={onAddBlock} testID="empty-day-block" />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 6 }}>
      {items.map((item) => {
        if (item.type === 'now') {
          return (
            <View key={item.key} style={styles.nowRow} testID="agenda-now">
              <View style={[styles.nowDot, { backgroundColor: theme.colors.danger }]} />
              <View style={[styles.nowLine, { backgroundColor: theme.colors.danger }]} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.colors.danger }}>
                {`${t('calendar.now')} · ${formatTimeOfDay(new Date(item.start))}`}
              </Text>
            </View>
          );
        }

        if (item.type === 'free') {
          const open = openGap === item.key;
          return (
            <View key={item.key}>
              <Pressable
                onPress={() => setOpenGap(open ? null : item.key)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                hitSlop={{ top: 8, bottom: 8 }}
                style={styles.gap}
                testID="agenda-free"
              >
                <View style={[styles.gapLine, { backgroundColor: theme.colors.border }]} />
                <Text style={{ fontSize: 12, fontWeight: open ? '600' : '400', color: open ? theme.colors.fg : theme.colors.muted }}>
                  {t('calendar.freeGap', { time: formatDurationMinutes(item.minutes) })}
                </Text>
                <Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} color={theme.colors.muted} />
              </Pressable>
              {open ? <SlotsPanel window={item} day={day} onPick={onFree} /> : null}
            </View>
          );
        }

        const b = item.booking;
        const blockItem = item.type === 'block';
        const color = blockItem ? theme.colors.muted2 : tone(b.status);
        const repeatKey = blockItem ? repeatLabelKey(b.repeat) : null;
        const range = `${formatTimeOfDay(new Date(item.start))} – ${formatTimeOfDay(new Date(item.end))}`;
        const services = b.services.map((s) => s.name).join(' + ');
        const waitingOutcome = !blockItem && needsOutcome({ ...b, kind: b.kind }, now);

        return (
          <Pressable
            key={item.key}
            onPress={() => onOpen(b)}
            onLongPress={() => onOpen(b)}
            delayLongPress={300}
            accessibilityRole="button"
            style={styles.row}
            testID={blockItem ? 'agenda-block' : 'agenda-visit'}
          >
            <View style={styles.timeCol}>
              <Text style={[styles.time, { color: theme.colors.fg }]}>{formatTimeOfDay(new Date(item.start))}</Text>
              <Text style={[styles.timeEnd, { color: theme.colors.muted }]}>{formatTimeOfDay(new Date(item.end))}</Text>
            </View>
            <View
              style={[
                styles.card,
                blockItem
                  ? { backgroundColor: theme.colors.surface2, borderStyle: 'dashed', borderColor: theme.colors.border, borderWidth: 1 }
                  : { backgroundColor: `${color}1f`, borderLeftColor: color, borderLeftWidth: 3 },
              ]}
            >
              <View style={styles.titleRow}>
                <Text style={{ flexShrink: 1, fontSize: 15, fontWeight: '600', color: theme.colors.fg }} numberOfLines={1}>
                  {bookingTitle(b, t('calendar.blockTitle'))}
                </Text>
                {b.kind === 'walk_in' ? (
                  <View style={[styles.tag, { borderColor: theme.colors.border }]}>
                    <Text style={{ fontSize: 10, fontWeight: '600', color: theme.colors.muted }}>{t('calendar.walkInTag')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }} numberOfLines={1}>
                {blockItem
                  ? [range, repeatKey ? t(repeatKey) : null].filter(Boolean).join(' · ')
                  : `${range} · ${services}`}
              </Text>
              {!blockItem && b.status === 'pending_confirmation' ? (
                <Text style={{ fontSize: 11, fontWeight: '600', color: theme.colors.warning, marginTop: 3 }}>
                  {bookingStatusLabel(b.status)}
                </Text>
              ) : null}
              {waitingOutcome ? (
                <Text style={{ fontSize: 11, fontWeight: '600', color: theme.colors.accent, marginTop: 3 }}>
                  {t('calendar.markOutcome')}
                </Text>
              ) : null}
              {item.nowAt !== undefined ? (
                <View style={[styles.nowRow, styles.nowInside]} testID="agenda-now">
                  <View style={[styles.nowDot, { backgroundColor: theme.colors.danger }]} />
                  <View style={[styles.nowLine, { backgroundColor: theme.colors.danger }]} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.colors.danger }}>
                    {`${t('calendar.now')} · ${formatTimeOfDay(new Date(item.nowAt))}`}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const PERIOD_KEY: Record<DayPeriod, string> = {
  morning: 'calendar.periodMorning',
  day: 'calendar.periodDay',
  evening: 'calendar.periodEvening',
};

/** The half hours of a free window, split into morning, day and evening. */
const SlotsPanel: React.FC<{ window: { start: number; end: number }; day: Date; onPick: (start: number) => void }> = ({
  window,
  day,
  onPick,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const dayStart = localDayStart(day).getTime();
  const slots = freeSlotStarts(window, day);
  const periods = (['morning', 'day', 'evening'] as const).filter((p) =>
    slots.some((ms) => periodOf((ms - dayStart) / 60_000) === p),
  );
  const [period, setPeriod] = useState<DayPeriod | null>(null);
  const shown = period && periods.includes(period) ? period : periods[0];
  if (!shown) return null;

  return (
    <View style={[styles.panel, { borderColor: theme.colors.border }]} testID="agenda-slots">
      {periods.length > 1 ? (
        <View style={styles.tabs}>
          {periods.map((p) => (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              hitSlop={{ top: 6, bottom: 6 }}
              accessibilityRole="button"
              accessibilityState={{ selected: p === shown }}
              style={[
                styles.tab,
                {
                  backgroundColor: p === shown ? theme.colors.fg : 'transparent',
                  borderColor: p === shown ? theme.colors.fg : theme.colors.border,
                },
              ]}
              testID={`slots-${p}`}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: p === shown ? theme.colors.bg : theme.colors.muted }}>
                {t(PERIOD_KEY[p])}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.slots}>
        {slots
          .filter((ms) => periodOf((ms - dayStart) / 60_000) === shown)
          .map((ms) => (
            <Pressable
              key={ms}
              onPress={() => onPick(ms)}
              accessibilityRole="button"
              style={[styles.slot, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              testID={`slot-${formatTimeOfDay(new Date(ms))}`}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'], color: theme.colors.fg }}>
                {formatTimeOfDay(new Date(ms))}
              </Text>
            </Pressable>
          ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
  timeCol: { width: 44, paddingTop: 2 },
  time: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  timeEnd: { fontSize: 11, marginTop: 2, fontVariant: ['tabular-nums'] },
  card: { flex: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  gap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 54, minHeight: 32 },
  gapLine: { width: 14, height: StyleSheet.hairlineWidth * 2 },
  panel: { marginLeft: 54, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 10, marginBottom: 4 },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  tab: { minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slot: { width: '23%', minHeight: 44, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  nowRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 38 },
  // Inside a card the row spans its own width, with a little room above it.
  nowInside: { paddingLeft: 0, marginTop: 8 },
  nowDot: { width: 7, height: 7, borderRadius: 3.5 },
  nowLine: { flex: 1, height: 1 },
  empty: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 20 },
});
