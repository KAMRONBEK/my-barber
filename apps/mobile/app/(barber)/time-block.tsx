// The barber takes time for themselves: lunch, a break, a private errand.
// Clients see the time as taken. It can repeat every day, on weekdays or weekly.

import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Text } from '../../src/atoms/Text';
import { Input } from '../../src/atoms/Input';
import { Button } from '../../src/atoms/Button';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { WhenPicker } from '../../src/molecules/WhenPicker';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import {
  createTimeBlock,
  getBarberMe,
  type BlockRepeat,
  type TimeBlockResult,
} from '../../src/lib/api';
import { invalidateBarberBookings } from '../../src/lib/bookingActions';
import { bookingErrorKey } from '../../src/lib/bookingErrors';
import { atMinutes, openingWindow } from '../../src/lib/calendarDay';
import { startFrom } from '../../src/lib/calendarForm';
import { useCalendarData } from '../../src/hooks/useCalendarData';
import { formatDurationMinutes, formatTimeOfDay } from '../../src/lib/format';
import { hapticSelection } from '../../src/lib/haptics';
import type { AppTheme } from '../../src/lib/restyle';

const DURATIONS = [30, 60, 90, 120, 180, 240];
const MAX_MINUTES = 12 * 60;
const REPEATS: { value: BlockRepeat; key: string }[] = [
  { value: 'none', key: 'timeBlock.repeatNone' },
  { value: 'daily', key: 'timeBlock.repeatDaily' },
  { value: 'weekdays', key: 'timeBlock.repeatWeekdays' },
  { value: 'weekly', key: 'timeBlock.repeatWeekly' },
];
const PRESETS = ['lunch', 'break', 'personal'] as const;

export default function TimeBlockScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ ts?: string }>();

  const meQuery = useQuery({ queryKey: ['barber', 'me'], queryFn: getBarberMe, staleTime: 30_000 });
  const window = openingWindow(meQuery.data?.barber?.workingHours);

  const [start, setStart] = useState(() => startFrom(params.ts));
  const [minutes, setMinutes] = useState(60);
  const [allDay, setAllDay] = useState(false);
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState<BlockRepeat>('none');
  const { bookings } = useCalendarData(start);

  const dayMinutes = Math.min(MAX_MINUTES, Math.ceil((window.close - window.open) / 30) * 30);

  function pickAllDay() {
    hapticSelection();
    setAllDay(true);
    setMinutes(dayMinutes);
    setStart((s) => atMinutes(s, window.open));
  }

  function pickMinutes(value: number) {
    hapticSelection();
    setAllDay(false);
    setMinutes(value);
  }

  const save = useMutation({
    mutationFn: () =>
      createTimeBlock({
        timestamp: start.toISOString(),
        durationMinutes: minutes,
        note: note.trim() || undefined,
        repeat,
      }),
    onSuccess: (result: TimeBlockResult) => {
      invalidateBarberBookings(queryClient);
      if (result.skipped.length > 0) {
        const days = result.skipped
          .slice(0, 6)
          .map((s) => {
            const d = new Date(s.timestamp);
            return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
          })
          .join(', ');
        const more = result.skipped.length > 6 ? ` +${result.skipped.length - 6}` : '';
        Alert.alert(
          t('timeBlock.skippedTitle'),
          t('timeBlock.skippedBody', { created: result.created, days: `${days}${more}` }),
        );
      }
      router.back();
    },
    onError: (error) => {
      const conflict = isAxiosError(error)
        ? (error.response?.data as { conflict?: { bookingId: string; timestamp: string } } | undefined)?.conflict
        : undefined;
      if (conflict) {
        const other = bookings.find((b) => b.bookingId === conflict.bookingId);
        const who = other
          ? `${other.clientFirstName} ${other.clientLastName}`.trim() || t('calendar.blockTitle')
          : t('calendar.blockTitle');
        Alert.alert(
          t('timeBlock.conflictTitle'),
          t('timeBlock.conflictBody', { name: who, time: formatTimeOfDay(new Date(conflict.timestamp)) }),
        );
        return;
      }
      Alert.alert(t('common.error'), t(bookingErrorKey(error)));
    },
  });

  const label = (text: string) => <Text style={[styles.label, { color: theme.colors.muted }]}>{text}</Text>;

  const pill = (text: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable
      key={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.pill,
        {
          backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
          borderColor: selected ? theme.colors.accent : theme.colors.border,
        },
      ]}
      testID={testID}
    >
      <Text style={{ fontSize: 14, fontWeight: '600', color: selected ? theme.colors.onAccent : theme.colors.fg }}>
        {text}
      </Text>
    </Pressable>
  );

  return (
    <ScreenLayout>
      <ScreenHeader title={t('timeBlock.title')} />
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {label(t('timeBlock.when'))}
          <WhenPicker value={start} onChange={setStart} minutes={minutes} />

          {label(t('timeBlock.duration'))}
          <View style={styles.wrap}>
            {DURATIONS.map((m) =>
              pill(formatDurationMinutes(m), !allDay && minutes === m, () => pickMinutes(m), `block-duration-${m}`),
            )}
            {pill(t('timeBlock.allDay'), allDay, pickAllDay, 'block-duration-all-day')}
          </View>

          {label(t('timeBlock.note'))}
          <View style={[styles.wrap, { marginBottom: 12 }]}>
            {PRESETS.map((p) =>
              pill(t(`timeBlock.presets.${p}`), note === t(`timeBlock.presets.${p}`), () => setNote(t(`timeBlock.presets.${p}`)), `block-preset-${p}`),
            )}
          </View>
          <Input
            placeholder={t('timeBlock.notePlaceholder')}
            value={note}
            onChangeText={setNote}
            maxLength={80}
            testID="block-note"
          />

          {label(t('timeBlock.repeat'))}
          <View style={styles.wrap}>
            {REPEATS.map((r) => pill(t(r.key), repeat === r.value, () => setRepeat(r.value), `block-repeat-${r.value}`))}
          </View>
          {repeat !== 'none' ? (
            <Text style={[styles.note, { color: theme.colors.muted }]}>{t('timeBlock.repeatNote')}</Text>
          ) : null}

          <View style={{ height: 16 }} />
          <Button fullWidth label={t('timeBlock.submit')} onPress={() => save.mutate()} loading={save.isPending} testID="block-submit" />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 12 },
  label: {
    marginTop: 16,
    marginBottom: 10,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { marginTop: 10, fontSize: 12 },
});
