// One booking or block opened from the calendar: what it is, who to call, and
// what the barber can do with it.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { popup } from '../../lib/popup';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Text } from '../../atoms/Text';
import { Button } from '../../atoms/Button';
import { BarberBookingActions } from '../../molecules/BarberBookingActions';
import { CallClientButton } from '../../molecules/CallClientButton';
import { deleteTimeBlock } from '../../lib/api';
import { invalidateBarberBookings, isAgreed } from '../../lib/bookingActions';
import { bookingErrorKey } from '../../lib/bookingErrors';
import { isBlock, shownMinutes, type CalendarBooking } from '../../lib/calendarDay';
import { rescheduleLink } from '../../lib/calendarForm';
import {
  bookingStatusLabel,
  formatDurationMinutes,
  formatTimeRange,
  formatUZS,
  formatDayMonth,
} from '../../lib/format';
import type { AppTheme } from '../../lib/restyle';
import { bookingTitle, repeatLabelKey, useToneColor } from './AgendaList';
import { useSheetStyle } from './sheet';
import { askToBlock } from '../../lib/moderation';

export interface BookingSheetProps {
  sheetRef: React.RefObject<React.ElementRef<typeof BottomSheetModal> | null>;
  booking: CalendarBooking | null;
}

export const BookingSheet: React.FC<BookingSheetProps> = ({ sheetRef, booking }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tone = useToneColor();
  const sheet = useSheetStyle();

  const close = () => sheetRef.current?.dismiss();

  const free = useMutation({
    mutationFn: (scope: 'one' | 'future') => deleteTimeBlock(String(booking?.bookingId), scope),
    onError: (error) => popup.error(t(bookingErrorKey(error))),
    onSettled: () => {
      invalidateBarberBookings(queryClient);
      close();
    },
  });

  function confirmFree(scope: 'one' | 'future') {
    const series = scope === 'future';
    popup.confirm(
      t(series ? 'calendar.freeSeriesConfirmTitle' : 'calendar.freeConfirmTitle'),
      t(series ? 'calendar.freeSeriesConfirmBody' : 'calendar.freeConfirmBody'),
      [
        { text: t('common.back'), style: 'cancel' },
        { text: t(series ? 'calendar.freeBlockSeries' : 'calendar.freeBlock'), style: 'destructive', onPress: () => free.mutate(scope) },
      ],
    );
  }

  function openReschedule(b: CalendarBooking) {
    close();
    router.push(rescheduleLink(b, bookingTitle(b, '')));
  }

  const row = (label: string, value: string) => (
    <View style={styles.detailRow} key={label}>
      <Text style={{ fontSize: 13, color: theme.colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '500', color: theme.colors.fg, flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );

  function body(b: CalendarBooking) {
    const start = new Date(b.timestamp);
    const length = shownMinutes(b);
    const when = `${formatDayMonth(start)}, ${formatTimeRange(start, length)}`;

    if (isBlock(b)) {
      const repeatKey = repeatLabelKey(b.repeat);
      return (
        <>
          <View style={{ alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.fg }}>
              {bookingTitle(b, t('calendar.blockTitle'))}
            </Text>
          </View>
          <View style={[styles.detailBox, { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border }]}>
            {row(t('requests.when'), when)}
            {row(t('requests.duration'), formatDurationMinutes(length))}
            {repeatKey ? row(t('timeBlock.repeat'), t(repeatKey)) : null}
          </View>
          <Button
            fullWidth
            variant="destructive"
            label={t('calendar.freeBlock')}
            onPress={() => confirmFree('one')}
            loading={free.isPending}
            testID="block-free"
          />
          {b.seriesId && b.repeat && b.repeat !== 'none' ? (
            <Button
              fullWidth
              variant="secondary"
              label={t('calendar.freeBlockSeries')}
              onPress={() => confirmFree('future')}
              disabled={free.isPending}
              testID="block-free-series"
            />
          ) : null}
        </>
      );
    }

    const color = tone(b.status);
    const price = b.services.reduce((sum, s) => sum + (s.price ?? 0), 0);
    const movable =
      new Date(b.timestamp).getTime() > Date.now() &&
      (b.status === 'pending_confirmation' || isAgreed(b.status));

    return (
      <>
        <View style={{ alignItems: 'center', marginBottom: 4 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.fg }}>{bookingTitle(b, '')}</Text>
          <Text style={{ fontSize: 13, color: theme.colors.muted, marginTop: 4 }}>
            {b.services.map((s) => s.name).join(' + ')}
          </Text>
          <View style={[styles.pill, { backgroundColor: `${color}20` }]}>
            <Text style={{ fontSize: 11, fontWeight: '600', color }}>{bookingStatusLabel(b.status ?? '')}</Text>
          </View>
          {b.kind === 'walk_in' ? (
            <Text style={{ fontSize: 11, color: theme.colors.muted, marginTop: 6 }}>{t('calendar.walkInTag')}</Text>
          ) : null}
        </View>
        <View style={[styles.detailBox, { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border }]}>
          {row(t('requests.when'), when)}
          {row(t('requests.duration'), formatDurationMinutes(length))}
          {row(t('booking.total'), formatUZS(price))}
          {b.note ? row(t('walkIn.note'), b.note) : null}
        </View>
        <CallClientButton phone={b.clientPhone} />
        {movable ? (
          <Button fullWidth variant="secondary" label={t('calendar.reschedule')} onPress={() => openReschedule(b)} testID="booking-reschedule" />
        ) : null}
        <BarberBookingActions
          bookingId={b.bookingId}
          status={b.status}
          timestamp={b.timestamp}
          agreedTimestamp={b.agreedTimestamp}
          onDone={close}
        />
        {b.clientId ? (
          <Button
            fullWidth
            variant="ghost"
            label={t('block.action')}
            onPress={() => askToBlock('client', b.clientId!)}
            testID="booking-block-client"
          />
        ) : null}
      </>
    );
  }

  return (
    <BottomSheetModal ref={sheetRef} enableDynamicSizing enablePanDownToClose {...sheet}>
      <BottomSheetView style={{ padding: 20, gap: 12 }}>{booking ? body(booking) : null}</BottomSheetView>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  pill: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  detailBox: { padding: 12, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, gap: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2, gap: 12 },
});
