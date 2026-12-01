// The barber writes down a client who has no account: who, which services and
// when. Confirmed straight away, and the time is taken for clients too.

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { calculateTotalDuration } from '@my-barber/types';
import { Text } from '../../src/atoms/Text';
import { Input } from '../../src/atoms/Input';
import { Button } from '../../src/atoms/Button';
import { Icon } from '../../src/atoms/Icon';
import { PhoneInput } from '../../src/molecules/PhoneInput';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { WhenPicker } from '../../src/molecules/WhenPicker';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { createWalkIn, getBarberServices } from '../../src/lib/api';
import { invalidateBarberBookings } from '../../src/lib/bookingActions';
import { bookingErrorKey } from '../../src/lib/bookingErrors';
import { DEFAULT_SERVICE_MINUTES, serviceMinutes } from '../../src/lib/duration';
import { formatAmountGrouped, formatDurationMinutes, formatTimeRange } from '../../src/lib/format';
import { hapticSelection } from '../../src/lib/haptics';
import { phoneFromLocal } from '../../src/lib/phone';
import { startFrom } from '../../src/lib/calendarForm';
import type { AppTheme } from '../../src/lib/restyle';

export default function WalkInScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ ts?: string }>();

  const [start, setStart] = useState(() => startFrom(params.ts));
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ name?: string; services?: string; phone?: string }>({});

  const servicesQuery = useQuery({
    queryKey: ['barber', 'services'],
    queryFn: getBarberServices,
    staleTime: 60_000,
  });
  const services = useMemo(
    () => (servicesQuery.data ?? []).filter((s) => s.isActive !== false),
    [servicesQuery.data],
  );
  const chosen = services.filter((s) => picked.includes(s.id));
  // The API counts a visit in whole half hours; the chips use the same length.
  const held = calculateTotalDuration(chosen) || DEFAULT_SERVICE_MINUTES;
  const total = chosen.reduce((sum, s) => sum + (s.price ?? 0), 0);

  const save = useMutation({
    mutationFn: () =>
      createWalkIn({
        timestamp: start.toISOString(),
        serviceIds: picked,
        guestName: name.trim(),
        guestPhone: phoneFromLocal(phone) ?? undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      invalidateBarberBookings(queryClient);
      router.back();
    },
    onError: (error) => {
      Alert.alert(t('common.error'), t(bookingErrorKey(error)));
    },
  });

  function onSubmit() {
    const next: typeof errors = {};
    if (!name.trim()) next.name = t('walkIn.nameRequired');
    if (picked.length === 0) next.services = t('walkIn.servicesRequired');
    if (phone.length > 0 && !phoneFromLocal(phone)) next.phone = t('walkIn.phoneInvalid');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    save.mutate();
  }

  function toggle(id: string) {
    hapticSelection();
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    setErrors((e) => ({ ...e, services: undefined }));
  }

  const label = (text: string) => (
    <Text style={[styles.label, { color: theme.colors.muted }]}>{text}</Text>
  );

  return (
    <ScreenLayout>
      <ScreenHeader title={t('walkIn.title')} />
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {label(t('walkIn.when'))}
          <WhenPicker value={start} onChange={setStart} minutes={held} allowPast />

          {label(t('walkIn.services'))}
          {servicesQuery.isPending ? (
            <ActivityIndicator color={theme.colors.accent} style={{ marginVertical: 16 }} />
          ) : services.length === 0 ? (
            <Text style={{ color: theme.colors.muted, marginBottom: 12 }}>{t('walkIn.noServices')}</Text>
          ) : (
            <View style={styles.services}>
              {services.map((s) => {
                const on = picked.includes(s.id);
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => toggle(s.id)}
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
                    testID={`walk-in-service-${s.id}`}
                  >
                    <View style={styles.flex}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: theme.colors.fg }}>{s.name}</Text>
                      <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }}>
                        {`${formatDurationMinutes(serviceMinutes([s]))} · ${formatAmountGrouped(s.price ?? 0)} ${t('common.sum')}`}
                      </Text>
                    </View>
                    {on ? <Icon name="check" size={18} color={theme.colors.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>
          )}
          {errors.services ? (
            <Text style={[styles.error, { color: theme.colors.danger }]}>{errors.services}</Text>
          ) : null}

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
            testID="walk-in-name"
          />
          <PhoneInput
            label={t('walkIn.phone')}
            value={phone}
            onChangeText={(v) => {
              setPhone(v);
              setErrors((e) => ({ ...e, phone: undefined }));
            }}
            errorText={errors.phone}
            testID="walk-in-phone"
          />
          <Input
            label={t('walkIn.note')}
            value={note}
            onChangeText={setNote}
            maxLength={300}
            multiline
            testID="walk-in-note"
          />

          {chosen.length > 0 ? (
            <Text style={[styles.summary, { color: theme.colors.fg }]}>
              {t('walkIn.total', {
                range: formatTimeRange(start, serviceMinutes(chosen)),
                amount: `${formatAmountGrouped(total)} ${t('common.sum')}`,
              })}
            </Text>
          ) : null}

          <Button
            fullWidth
            label={t('walkIn.submit')}
            onPress={onSubmit}
            loading={save.isPending}
            testID="walk-in-submit"
          />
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
  services: { gap: 8, marginBottom: 8 },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  error: { fontSize: 12, marginBottom: 8 },
  summary: { fontSize: 14, fontWeight: '600', textAlign: 'center', marginVertical: 12 },
});
