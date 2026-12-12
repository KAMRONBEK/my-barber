// A client asks to move a booking to another time. The barber answers the new
// time like a new request, so nothing is final here: the screen says so.

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import { CLIENT_RESCHEDULE_CUTOFF_HOURS } from '@my-barber/config';
import { calculateTotalDuration } from '@my-barber/types';
import { Text } from '../../src/atoms/Text';
import { Button } from '../../src/atoms/Button';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { DATE_STRIP_DAYS, DateStrip } from '../../src/organisms/DateStrip';
import { SlotGrid } from '../../src/organisms/SlotGrid';
import {
  type ApiBarberFull,
  getBarbers,
  getBookingsForBarberDay,
  rescheduleClientBooking,
} from '../../src/lib/api';
import {
  UPCOMING_QUERY_KEY,
  canClientReschedule,
  fetchClientBookings,
  type ClientBooking,
} from '../../src/lib/bookings';
import { bookingErrorKey } from '../../src/lib/bookingErrors';
import { cancelArrivalCheckin } from '../../src/lib/arrivalNotifications';
import {
  formatDayMonth,
  formatTimeOfDay,
  formatWeekdayLong,
  formatWeekdayShort,
  toDateKey,
} from '../../src/lib/format';
import { hapticSuccess } from '../../src/lib/haptics';
import { loadErrorKey } from '../../src/lib/loadError';
import { popup } from '../../src/lib/popup';
import { queryKeys, STALE } from '../../src/lib/query';
import { deriveSlots, firstDayWithTimes, workingWindowForWeekday } from '../../src/lib/slots';
import type { AppTheme } from '../../src/lib/restyle';
import { tz } from '../../src/lib/tashkent';

export default function MoveBookingScreen() {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();

  const upcoming = useQuery({
    queryKey: UPCOMING_QUERY_KEY,
    queryFn: () => fetchClientBookings('upcoming'),
    staleTime: 30_000,
  });
  const barbers = useQuery({
    queryKey: queryKeys.barbers,
    queryFn: () => getBarbers(0, 50),
    staleTime: STALE.banner,
  });

  const booking = upcoming.data?.find((b) => b.id === bookingId);
  const barber = barbers.data?.find((b) => b.id === booking?.barber_id);

  let body: React.ReactNode;
  if (upcoming.isPending || barbers.isPending) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.accent} />
      </View>
    );
  } else if (upcoming.isError || barbers.isError) {
    body = (
      <View style={styles.center}>
        <Text style={{ color: theme.colors.danger, marginBottom: 12 }}>
          {t(loadErrorKey(upcoming.error ?? barbers.error))}
        </Text>
        <Button
          label={t('common.retry')}
          onPress={() => {
            void upcoming.refetch();
            void barbers.refetch();
          }}
        />
      </View>
    );
  } else if (!booking || !barber || !canClientReschedule(booking)) {
    body = (
      <View style={styles.center}>
        <Text style={{ color: theme.colors.muted, textAlign: 'center', marginBottom: 12 }}>
          {t('clientReschedule.notFound')}
        </Text>
        <Button label={t('common.back')} variant="secondary" onPress={() => router.back()} />
      </View>
    );
  } else {
    body = <MoveForm booking={booking} barber={barber} />;
  }

  return (
    <ScreenLayout>
      <ScreenHeader title={t('clientReschedule.title')} />
      {body}
    </ScreenLayout>
  );
}

const MoveForm: React.FC<{ booking: ClientBooking; barber: ApiBarberFull }> = ({ booking, barber }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();

  const minutes = useMemo(
    () => calculateTotalDuration((booking.services ?? []).map((s) => ({ durationMinutes: s.durationMinutes }))),
    [booking.services],
  );
  const daysOff = barber.daysOff ?? [];
  const isOff = (d: Date) => daysOff.includes(tz.day(d));

  const [day, setDay] = useState<Date>(() =>
    firstDayWithTimes({
      totalMinutes: minutes,
      working: workingWindowForWeekday(tz.day(new Date()), barber.workingHours),
      days: DATE_STRIP_DAYS,
      isOff,
    }),
  );
  const [slot, setSlot] = useState<Date | null>(null);

  const dayKey = toDateKey(day);
  const dayBookings = useQuery({
    queryKey: queryKeys.bookings(barber.id, dayKey),
    queryFn: () => getBookingsForBarberDay(barber.id, dayKey),
    staleTime: STALE.bookings,
  });

  // The booking's own place is free for itself: moving it by 15 minutes is allowed.
  const slots = useMemo(
    () =>
      deriveSlots({
        day,
        totalMinutes: minutes,
        existing: (dayBookings.data ?? []).filter((b) => (b.bookingId ?? b.id) !== booking.id),
        working: workingWindowForWeekday(tz.day(day), barber.workingHours),
      }),
    [day, minutes, dayBookings.data, booking.id, barber.workingHours],
  );

  React.useEffect(() => {
    if (slot && !slots.some((s) => s.available && s.startAt.getTime() === slot.getTime())) setSlot(null);
  }, [slots, slot]);

  const move = useMutation({
    mutationFn: () => {
      if (!slot) throw new Error('no slot');
      return rescheduleClientBooking(booking.id, slot.toISOString());
    },
    onSuccess: async () => {
      hapticSuccess();
      // The reminder was set for the old time, and the booking now waits for an answer.
      await cancelArrivalCheckin(booking.id);
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      popup.notice(t('clientReschedule.sent'));
      router.back();
    },
    onError: (error) => {
      popup.error(t(bookingErrorKey(error)));
      // Someone may have just taken the time, or the rules changed: show what is true now.
      void qc.invalidateQueries({ queryKey: queryKeys.bookings(barber.id, dayKey) });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  const current = new Date(booking.timestamp);
  const services = (booking.services ?? []).map((s) => s.name).join(' + ');

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Text style={{ color: theme.colors.muted, fontSize: 13 }}>
          {t('clientReschedule.current', {
            when: `${formatWeekdayShort(current)} · ${formatDayMonth(current)} · ${formatTimeOfDay(current)}`,
          })}
        </Text>
        <Text style={{ color: theme.colors.fg, fontSize: 16, fontWeight: '600', marginTop: 4 }} numberOfLines={2}>
          {`${barber.firstName} ${barber.lastName}`.trim()}
          {services ? ` · ${services}` : ''}
        </Text>
      </View>

      <Text style={[styles.heading, { color: theme.colors.fg }]}>{t('booking.pickDay')}</Text>
      <DateStrip
        startDate={new Date()}
        selected={day}
        isDisabled={isOff}
        disabledCaption={t('booking.dayOffChip')}
        onSelect={(d) => {
          setDay(d);
          setSlot(null);
        }}
      />

      <Text style={[styles.heading, { color: theme.colors.fg, marginBottom: 6 }]}>{t('booking.pickTime')}</Text>
      <Text style={{ color: theme.colors.muted, fontSize: 13, marginBottom: 12 }}>
        {t('booking.timesTashkent', { dayLong: formatWeekdayLong(day), date: formatDayMonth(day) })}
      </Text>
      {isOff(day) ? (
        <Text style={{ color: theme.colors.muted, fontSize: 13 }}>{t('booking.dayOffNote')}</Text>
      ) : dayBookings.isError && !dayBookings.data ? (
        // Without the day's bookings every time would look free.
        <View style={{ gap: 12, alignItems: 'flex-start' }}>
          <Text style={{ color: theme.colors.danger, fontSize: 13 }}>{t(loadErrorKey(dayBookings.error))}</Text>
          <Button label={t('common.retry')} onPress={() => dayBookings.refetch()} />
        </View>
      ) : (
        <SlotGrid slots={slots} loading={dayBookings.isPending} selected={slot} onSelect={setSlot} />
      )}

      <Text style={{ color: theme.colors.muted, fontSize: 12, marginTop: 20, lineHeight: 17 }}>
        {t('clientReschedule.note', { hours: CLIENT_RESCHEDULE_CUTOFF_HOURS })}
      </Text>
      <View style={{ marginTop: 16 }}>
        <Button
          fullWidth
          label={t('clientReschedule.submit')}
          onPress={() => move.mutate()}
          disabled={!slot || !dayBookings.data}
          loading={move.isPending}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginTop: 8 },
  heading: { fontSize: 17, fontWeight: '600', marginTop: 22, marginBottom: 12 },
});
