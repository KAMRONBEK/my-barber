// Moves one of the barber's bookings to another time. The client is told.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { popup } from '../../src/lib/popup';
import { useDiscardGuard } from '../../src/hooks/useDiscardGuard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Text } from '../../src/atoms/Text';
import { Button } from '../../src/atoms/Button';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { WhenPicker } from '../../src/molecules/WhenPicker';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { rescheduleBarberBooking } from '../../src/lib/api';
import { invalidateBarberBookings } from '../../src/lib/bookingActions';
import { bookingErrorKey } from '../../src/lib/bookingErrors';
import { startFrom } from '../../src/lib/calendarForm';
import { formatDayMonth, formatTimeOfDay } from '../../src/lib/format';
import { hapticSuccess } from '../../src/lib/haptics';
import type { AppTheme } from '../../src/lib/restyle';

export default function RescheduleScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string; ts?: string; minutes?: string; name?: string }>();

  const current = startFrom(params.ts);
  const [start, setStart] = useState(current);
  const minutes = Number(params.minutes) > 0 ? Number(params.minutes) : 30;

  const unchanged = start.getTime() === current.getTime();
  const allowLeave = useDiscardGuard(!unchanged);

  const save = useMutation({
    mutationFn: () => rescheduleBarberBooking(String(params.id), start.toISOString()),
    onSuccess: () => {
      hapticSuccess();
      invalidateBarberBookings(queryClient);
      allowLeave();
      router.back();
    },
    onError: (error) => {
      popup.error(t(bookingErrorKey(error)));
    },
  });

  return (
    <ScreenLayout>
      <ScreenHeader title={t('reschedule.title')} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {params.name ? (
          <Text style={{ fontSize: 17, fontWeight: '700', color: theme.colors.fg }}>{params.name}</Text>
        ) : null}
        <Text style={{ fontSize: 13, color: theme.colors.muted, marginTop: 4, marginBottom: 20 }}>
          {t('reschedule.current', { when: `${formatDayMonth(current)}, ${formatTimeOfDay(current)}` })}
        </Text>

        <WhenPicker value={start} onChange={setStart} minutes={minutes} ignoreId={String(params.id)} />

        <Text style={{ fontSize: 12, color: theme.colors.muted, marginVertical: 16 }}>{t('reschedule.notice')}</Text>
        <View>
          <Button
            fullWidth
            label={t('reschedule.submit')}
            onPress={() => (unchanged ? router.back() : save.mutate())}
            loading={save.isPending}
            testID="reschedule-submit"
          />
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 12 },
});
