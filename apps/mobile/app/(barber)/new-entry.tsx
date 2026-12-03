// One screen for everything the barber adds by hand: a client who came without
// the app, or time kept for themselves. Rows open in place, like a form in a
// settings list, so the whole thing fits without a long scroll.

import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { popup } from '../../src/lib/popup';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { calculateTotalDuration } from '@my-barber/types';
import { Text } from '../../src/atoms/Text';
import { Input } from '../../src/atoms/Input';
import { RevealFocusedContext } from '../../src/lib/revealContext';
import { useRevealFocused } from '../../src/hooks/useRevealFocused';
import { useDiscardGuard } from '../../src/hooks/useDiscardGuard';
import { Icon, type IconName } from '../../src/atoms/Icon';
import { PhoneInput } from '../../src/molecules/PhoneInput';
import { WhenPicker } from '../../src/molecules/WhenPicker';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import {
  createTimeBlock,
  createWalkIn,
  getBarberMe,
  getBarberServices,
  type BlockRepeat,
  type TimeBlockResult,
} from '../../src/lib/api';
import { invalidateBarberBookings } from '../../src/lib/bookingActions';
import { bookingErrorKey } from '../../src/lib/bookingErrors';
import { atMinutes, openingWindow } from '../../src/lib/calendarDay';
import { startFrom } from '../../src/lib/calendarForm';
import { useCalendarData } from '../../src/hooks/useCalendarData';
import { DEFAULT_SERVICE_MINUTES, serviceMinutes } from '../../src/lib/duration';
import {
  formatAmountGrouped,
  formatDayMonth,
  formatDurationMinutes,
  formatTimeOfDay,
  formatTimeRange,
  formatWeekdayShort,
} from '../../src/lib/format';
import { hapticSelection, hapticSuccess } from '../../src/lib/haptics';
import { phoneFromLocal } from '../../src/lib/phone';
import type { AppTheme } from '../../src/lib/restyle';

type Mode = 'client' | 'block';
type OpenRow = 'when' | 'services' | 'repeat' | null;

const DURATIONS = [30, 60, 90, 120, 180, 240];
const MAX_MINUTES = 12 * 60;
const REPEATS: { value: BlockRepeat; key: string }[] = [
  { value: 'none', key: 'timeBlock.repeatNone' },
  { value: 'daily', key: 'timeBlock.repeatDaily' },
  { value: 'weekdays', key: 'timeBlock.repeatWeekdays' },
  { value: 'weekly', key: 'timeBlock.repeatWeekly' },
];
const PRESETS = ['lunch', 'break', 'personal'] as const;

export default function NewEntryScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const { reveal, onScroll } = useRevealFocused(scrollRef);
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ ts?: string; mode?: string }>();

  const [mode, setMode] = useState<Mode>(params.mode === 'block' ? 'block' : 'client');
  const [start, setStart] = useState(() => startFrom(params.ts));
  const [open, setOpen] = useState<OpenRow>(null);

  // A client
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ name?: string; services?: string; phone?: string }>({});

  // Own time
  const [minutes, setMinutes] = useState(60);
  const [allDay, setAllDay] = useState(false);
  const [title, setTitle] = useState('');
  const [repeat, setRepeat] = useState<BlockRepeat>('none');

  // Leaving with something typed or chosen asks first.
  const dirty =
    mode === 'client'
      ? name.trim() !== '' || phone !== '' || note.trim() !== '' || picked.length > 0
      : title.trim() !== '' || repeat !== 'none' || allDay || minutes !== 60;
  const allowLeave = useDiscardGuard(dirty);

  const servicesQuery = useQuery({
    queryKey: ['barber', 'services'],
    queryFn: getBarberServices,
    staleTime: 60_000,
  });
  const meQuery = useQuery({ queryKey: ['barber', 'me'], queryFn: getBarberMe, staleTime: 30_000 });
  const { bookings } = useCalendarData(start);
  const hours = openingWindow(meQuery.data?.barber?.workingHours);
  const services = useMemo(
    () => (servicesQuery.data ?? []).filter((s) => s.isActive !== false),
    [servicesQuery.data],
  );
  const chosen = services.filter((s) => picked.includes(s.id));

  // How long the chosen time has to be free, in the same half hours the API counts.
  const held =
    mode === 'client' ? calculateTotalDuration(chosen) || DEFAULT_SERVICE_MINUTES : minutes;
  const shown = mode === 'client' ? serviceMinutes(chosen) : minutes;
  const dayMinutes = Math.min(MAX_MINUTES, Math.ceil((hours.close - hours.open) / 30) * 30);

  // The keyboard belongs to this form; it must not follow the barber back.
  const onDone = () => {
    Keyboard.dismiss();
    invalidateBarberBookings(queryClient);
  };

  const saveClient = useMutation({
    mutationFn: () =>
      createWalkIn({
        timestamp: start.toISOString(),
        serviceIds: picked,
        guestName: name.trim(),
        guestPhone: phoneFromLocal(phone) ?? undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      hapticSuccess();
      onDone();
      allowLeave();
      router.back();
    },
    onError: (error) => {
      popup.error(t(bookingErrorKey(error)));
    },
  });

  const saveBlock = useMutation({
    mutationFn: () =>
      createTimeBlock({
        timestamp: start.toISOString(),
        durationMinutes: minutes,
        note: title.trim() || undefined,
        repeat,
      }),
    onSuccess: (result: TimeBlockResult) => {
      hapticSuccess();
      onDone();
      if (result.skipped.length > 0) {
        const days = result.skipped
          .slice(0, 6)
          .map((s) => {
            const d = new Date(s.timestamp);
            return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
          })
          .join(', ');
        const more = result.skipped.length > 6 ? ` +${result.skipped.length - 6}` : '';
        popup.notice(
          t('timeBlock.skippedTitle'),
          t('timeBlock.skippedBody', { created: result.created, days: `${days}${more}` }),
        );
      }
      allowLeave();
      router.back();
    },
    onError: (error) => {
      const conflict = isAxiosError(error)
        ? (
            error.response?.data as
              | { conflict?: { bookingId: string; timestamp: string } }
              | undefined
          )?.conflict
        : undefined;
      if (conflict) {
        const other = bookings.find((b) => b.bookingId === conflict.bookingId);
        const who = other
          ? `${other.clientFirstName} ${other.clientLastName}`.trim() || t('calendar.blockTitle')
          : t('calendar.blockTitle');
        popup.error(
          t('timeBlock.conflictTitle'),
          t('timeBlock.conflictBody', {
            name: who,
            time: formatTimeOfDay(new Date(conflict.timestamp)),
          }),
        );
        return;
      }
      popup.error(t(bookingErrorKey(error)));
    },
  });

  const saving = saveClient.isPending || saveBlock.isPending;

  function submit() {
    if (saving) return;
    if (mode === 'block') {
      saveBlock.mutate();
      return;
    }
    const next: typeof errors = {};
    if (!name.trim()) next.name = t('walkIn.nameRequired');
    if (picked.length === 0) next.services = t('walkIn.servicesRequired');
    if (phone.length > 0 && !phoneFromLocal(phone)) next.phone = t('walkIn.phoneInvalid');
    setErrors(next);
    if (next.services) setOpen('services');
    if (Object.keys(next).length > 0) return;
    saveClient.mutate();
  }

  function toggleRow(row: Exclude<OpenRow, null>) {
    hapticSelection();
    setOpen((o) => (o === row ? null : row));
  }

  function toggleService(id: string) {
    hapticSelection();
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    setErrors((e) => ({ ...e, services: undefined }));
  }

  function pickMinutes(value: number) {
    hapticSelection();
    setAllDay(false);
    setMinutes(value);
  }

  function pickAllDay() {
    hapticSelection();
    setAllDay(true);
    setMinutes(dayMinutes);
    setStart((s) => atMinutes(s, hours.open));
  }

  const whenText = `${formatWeekdayShort(start)}, ${formatDayMonth(start)} · ${formatTimeRange(start, shown)}`;
  const repeatText = (() => {
    const key = REPEATS.find((r) => r.value === repeat)?.key ?? 'timeBlock.repeatNone';
    return repeat === 'none' ? t(key) : t('entry.repeatDays', { label: t(key) });
  })();
  const servicesText = chosen.length
    ? `${chosen.map((s) => s.name).join(' + ')} · ${formatDurationMinutes(serviceMinutes(chosen))} · ${formatAmountGrouped(
        chosen.reduce((sum, s) => sum + (s.price ?? 0), 0),
      )} ${t('common.sum')}`
    : t('entry.pickServices');

  const row = (
    id: Exclude<OpenRow, null>,
    icon: IconName,
    label: string,
    value: string,
    body: React.ReactNode,
    error?: string,
  ) => (
    <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
      <Pressable
        onPress={() => toggleRow(id)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open === id }}
        style={styles.rowHead}
        testID={`entry-row-${id}`}
      >
        <Icon name={icon} size={18} color={theme.colors.muted} />
        <View style={styles.flex}>
          <Text
            style={[styles.rowLabel, { color: error ? theme.colors.danger : theme.colors.muted }]}
          >
            {label}
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: chosenOrFilled(value) ? theme.colors.fg : theme.colors.muted2,
            }}
            numberOfLines={2}
          >
            {value}
          </Text>
          {error ? (
            <Text style={{ fontSize: 12, color: theme.colors.danger, marginTop: 2 }}>{error}</Text>
          ) : null}
        </View>
        <Icon
          name={open === id ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={theme.colors.muted}
        />
      </Pressable>
      {open === id ? <View style={styles.rowBody}>{body}</View> : null}
    </View>
  );

  const chosenOrFilled = (value: string) => value !== t('entry.pickServices');

  const pill = (text: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable
      key={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.pill,
        {
          backgroundColor: selected ? theme.colors.fg : theme.colors.surface,
          borderColor: selected ? theme.colors.fg : theme.colors.border,
        },
      ]}
      testID={testID}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: selected ? theme.colors.bg : theme.colors.fg,
        }}
      >
        {text}
      </Text>
    </Pressable>
  );

  const whenBody = (
    <View>
      <WhenPicker value={start} onChange={setStart} minutes={held} allowPast={mode === 'client'} />
      {mode === 'block' ? (
        <>
          <Text style={[styles.subLabel, { color: theme.colors.muted }]}>
            {t('timeBlock.duration')}
          </Text>
          <View style={styles.wrap}>
            {DURATIONS.map((m) =>
              pill(
                formatDurationMinutes(m),
                !allDay && minutes === m,
                () => pickMinutes(m),
                `entry-duration-${m}`,
              ),
            )}
            {pill(t('timeBlock.allDay'), allDay, pickAllDay, 'entry-duration-all-day')}
          </View>
        </>
      ) : null}
    </View>
  );

  const servicesBody = servicesQuery.isPending ? (
    <ActivityIndicator color={theme.colors.accent} />
  ) : services.length === 0 ? (
    <Text style={{ color: theme.colors.muted }}>{t('walkIn.noServices')}</Text>
  ) : (
    <View style={{ gap: 8 }}>
      {services.map((s) => {
        const on = picked.includes(s.id);
        return (
          <Pressable
            key={s.id}
            onPress={() => toggleService(s.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[
              styles.service,
              {
                backgroundColor: theme.colors.surface,
                borderColor: on ? theme.colors.accent : theme.colors.border,
                borderWidth: on ? 1.5 : StyleSheet.hairlineWidth,
              },
            ]}
            testID={`entry-service-${s.id}`}
          >
            <View style={styles.flex}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: theme.colors.fg }}>
                {s.name}
              </Text>
              <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }}>
                {`${formatDurationMinutes(serviceMinutes([s]))} · ${formatAmountGrouped(s.price ?? 0)} ${t('common.sum')}`}
              </Text>
            </View>
            {on ? <Icon name="check" size={18} color={theme.colors.accent} /> : null}
          </Pressable>
        );
      })}
    </View>
  );

  const repeatBody = (
    <View>
      <View style={styles.wrap}>
        {REPEATS.map((r) =>
          pill(t(r.key), repeat === r.value, () => setRepeat(r.value), `entry-repeat-${r.value}`),
        )}
      </View>
      {repeat !== 'none' ? (
        <Text style={[styles.hint, { color: theme.colors.muted }]}>
          {t('timeBlock.repeatNote')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <ScreenLayout>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.topSide}
          testID="entry-close"
        >
          <Icon name="x" size={22} color={theme.colors.fg} />
        </Pressable>
        <Text style={{ fontSize: 17, fontWeight: '700', color: theme.colors.fg }}>
          {t('entry.title')}
        </Text>
        <Pressable
          onPress={submit}
          disabled={saving}
          accessibilityRole="button"
          style={[styles.done, { backgroundColor: theme.colors.fg, opacity: saving ? 0.6 : 1 }]}
          testID="entry-done"
        >
          {saving ? (
            <ActivityIndicator size="small" color={theme.colors.bg} />
          ) : (
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.bg }}>
              {t('entry.done')}
            </Text>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: Math.max(insets.bottom, 16) + 24,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <RevealFocusedContext.Provider value={reveal}>
            <View
              style={[styles.segment, { backgroundColor: theme.colors.surface2 }]}
              testID="entry-mode"
            >
              {(['client', 'block'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => {
                    hapticSelection();
                    setMode(m);
                    setOpen(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === m }}
                  style={[
                    styles.segmentItem,
                    {
                      backgroundColor: mode === m ? theme.colors.surface : 'transparent',
                      borderColor: mode === m ? theme.colors.border : 'transparent',
                    },
                  ]}
                  testID={`entry-mode-${m}`}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: mode === m ? '700' : '500',
                      color: mode === m ? theme.colors.fg : theme.colors.muted,
                    }}
                  >
                    {t(m === 'client' ? 'entry.tabClient' : 'entry.tabBlock')}
                  </Text>
                </Pressable>
              ))}
            </View>

            {mode === 'client' ? (
              <>
                {row('when', 'clock', t('walkIn.when'), whenText, whenBody)}
                {row(
                  'services',
                  'list',
                  t('walkIn.services'),
                  servicesText,
                  servicesBody,
                  errors.services,
                )}
                <View style={styles.field}>
                  <Input
                    label={t('walkIn.name')}
                    placeholder={t('walkIn.namePlaceholder')}
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      setErrors((e) => ({ ...e, name: undefined }));
                    }}
                    errorText={errors.name}
                    maxLength={80}
                    autoCapitalize="words"
                    testID="entry-name"
                  />
                  <PhoneInput
                    label={t('walkIn.phone')}
                    value={phone}
                    onChangeText={(v) => {
                      setPhone(v);
                      setErrors((e) => ({ ...e, phone: undefined }));
                    }}
                    errorText={errors.phone}
                    testID="entry-phone"
                  />
                  <Input
                    label={t('walkIn.note')}
                    value={note}
                    onChangeText={setNote}
                    maxLength={300}
                    multiline
                    testID="entry-note"
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.field}>
                  <Input
                    label={t('timeBlock.note')}
                    placeholder={t('timeBlock.notePlaceholder')}
                    value={title}
                    onChangeText={setTitle}
                    maxLength={80}
                    testID="entry-title"
                  />
                  <View style={[styles.wrap, { marginTop: -4 }]}>
                    {PRESETS.map((p) =>
                      pill(
                        t(`timeBlock.presets.${p}`),
                        title === t(`timeBlock.presets.${p}`),
                        () => setTitle(t(`timeBlock.presets.${p}`)),
                        `entry-preset-${p}`,
                      ),
                    )}
                  </View>
                </View>
                {row('when', 'clock', t('walkIn.when'), whenText, whenBody)}
                {row('repeat', 'refresh', t('timeBlock.repeat'), repeatText, repeatBody)}
                <Text style={[styles.hint, { color: theme.colors.muted, marginTop: 12 }]}>
                  {t('entry.blockHint')}
                </Text>
              </>
            )}
          </RevealFocusedContext.Provider>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topSide: { width: 64, height: 44, justifyContent: 'center' },
  done: {
    minWidth: 64,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 3, marginTop: 4, marginBottom: 8 },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    minHeight: 56,
  },
  rowLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  rowBody: { paddingBottom: 14 },
  field: { paddingTop: 14 },
  subLabel: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  pill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  hint: { fontSize: 12 },
});
