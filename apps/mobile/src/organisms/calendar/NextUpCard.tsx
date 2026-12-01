// The visit that is on now or comes next, with the three things a barber does
// first: call, move it, or answer a request.

import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { popup } from '../../lib/popup';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Text } from '../../atoms/Text';
import { Icon, type IconName } from '../../atoms/Icon';
import { patchBookingStatus } from '../../lib/api';
import { invalidateBarberBookings, isAgreed } from '../../lib/bookingActions';
import { bookingErrorKey } from '../../lib/bookingErrors';
import { rescheduleLink } from '../../lib/calendarForm';
import type { AgendaItem } from '../../lib/calendarDay';
import { formatDurationMinutes, formatTimeOfDay } from '../../lib/format';
import type { AppTheme } from '../../lib/restyle';
import { bookingTitle } from './AgendaList';

export interface NextUpCardProps {
  item: AgendaItem & { type: 'visit' };
  now: number;
  onOpen: () => void;
}

export const NextUpCard: React.FC<NextUpCardProps> = ({ item, now, onOpen }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const b = item.booking;

  const confirm = useMutation({
    mutationFn: () => patchBookingStatus(b.bookingId, 'confirmed'),
    onError: (error) => popup.error(t(bookingErrorKey(error))),
    onSettled: () => invalidateBarberBookings(queryClient),
  });

  const ongoing = item.start <= now;
  const label = ongoing
    ? t('calendar.nextNow')
    : t('calendar.nextIn', { time: formatDurationMinutes(Math.max(1, Math.ceil((item.start - now) / 60_000))) });
  const pending = b.status === 'pending_confirmation';
  const movable = !ongoing && (pending || isAgreed(b.status));

  const actions: { key: string; icon: IconName; label: string; onPress: () => void; busy?: boolean; primary?: boolean }[] = [];
  if (b.clientPhone) {
    actions.push({ key: 'call', icon: 'phone', label: t('calendar.callShort'), onPress: () => void Linking.openURL(`tel:${b.clientPhone}`) });
  }
  if (movable) {
    actions.push({ key: 'move', icon: 'clock', label: t('calendar.reschedule'), onPress: () => router.push(rescheduleLink(b, bookingTitle(b, ''))) });
  }
  if (pending && !ongoing) {
    actions.push({ key: 'accept', icon: 'check', label: t('barberActions.confirm.label'), onPress: () => confirm.mutate(), busy: confirm.isPending, primary: true });
  } else {
    actions.push({ key: 'open', icon: 'chevron-right', label: t('calendar.open'), onPress: onOpen });
  }

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      style={[styles.card, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
      testID="next-up"
    >
      <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: theme.colors.muted }}>
        {label}
      </Text>
      <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.fg, marginTop: 3 }} numberOfLines={1}>
        {bookingTitle(b, '')}
      </Text>
      <Text style={{ fontSize: 13, color: theme.colors.muted, marginTop: 2 }} numberOfLines={1}>
        {`${formatTimeOfDay(new Date(item.start))} – ${formatTimeOfDay(new Date(item.end))} · ${b.services.map((s) => s.name).join(' + ')}`}
      </Text>
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable
            key={a.key}
            onPress={a.onPress}
            disabled={a.busy}
            accessibilityRole="button"
            hitSlop={{ top: 4, bottom: 4 }}
            style={[
              styles.action,
              {
                backgroundColor: a.primary ? theme.colors.fg : 'transparent',
                borderColor: a.primary ? theme.colors.fg : theme.colors.border,
                opacity: a.busy ? 0.6 : 1,
              },
            ]}
            testID={`next-up-${a.key}`}
          >
            <Icon name={a.icon} size={15} color={a.primary ? theme.colors.bg : theme.colors.fg} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: a.primary ? theme.colors.bg : theme.colors.fg }} numberOfLines={1}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
});
