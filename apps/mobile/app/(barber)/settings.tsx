// The barber's contact details, address and working hours.

import React, { useEffect, useRef, useState } from 'react';
import { RevealFocusedContext } from '../../src/lib/revealContext';
import { useRevealFocused } from '../../src/hooks/useRevealFocused';
import { useDiscardGuard } from '../../src/hooks/useDiscardGuard';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { popup } from '../../src/lib/popup';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Text } from '../../src/atoms/Text';
import { Input, type InputProps } from '../../src/atoms/Input';
import { Button } from '../../src/atoms/Button';
import { Icon } from '../../src/atoms/Icon';
import { PhoneInput } from '../../src/molecules/PhoneInput';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { getBarberMe, updateBarberProfile } from '../../src/lib/api';
import { refreshBarberProfile } from '../../src/lib/approval';
import { authErrorKey } from '../../src/lib/authErrors';
import { loadErrorKey } from '../../src/lib/loadError';
import {
  buildBarberUpdate,
  conflictDates,
  invalidateBarberProfile,
  saveErrorKey,
  settingsValuesFrom,
  toggleDayOff,
  WEEK_ORDER,
  type BarberSettingsErrors,
  type BarberSettingsUpdate,
  type BarberSettingsValues,
} from '../../src/lib/barberSettings';
import { useLocationPickerStore, type PickedLocation } from '../../src/lib/locationPicker';
import { usePhoneChangeStore } from '../../src/lib/phoneChange';
import { extractBarberCoordinate } from '../../src/lib/maps';
import { hapticSelection } from '../../src/lib/haptics';
import { maskTime } from '../../src/lib/signupForm';
import type { AppTheme } from '../../src/lib/restyle';

type TextField = Exclude<keyof BarberSettingsValues, 'daysOff'>;

export default function BarberSettingsScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const { reveal, onScroll } = useRevealFocused(scrollRef);

  // Shares its key with the profile tab and the portfolio editor.
  const meQuery = useQuery({
    queryKey: ['barber', 'me'],
    queryFn: getBarberMe,
    staleTime: 30_000,
  });
  const barber = meQuery.data?.barber;

  const [values, setValues] = useState<BarberSettingsValues | null>(null);
  const [errors, setErrors] = useState<BarberSettingsErrors>({});
  const [point, setPoint] = useState<PickedLocation | null>(null);

  // Leaving with edits that were not saved asks first.
  const dirty =
    !!barber &&
    values !== null &&
    (point !== null || JSON.stringify(values) !== JSON.stringify(settingsValuesFrom(barber)));
  const allowLeave = useDiscardGuard(dirty);

  // Filled once: a later refetch must not overwrite what is being typed.
  const loadedRef = useRef(false);
  useEffect(() => {
    if (!barber || loadedRef.current) return;
    loadedRef.current = true;
    setValues(settingsValuesFrom(barber));
  }, [barber]);

  // The map screen hands its result back through the picker store.
  const picked = useLocationPickerStore((s) => s.result);
  const clearPicked = useLocationPickerStore((s) => s.clear);
  useEffect(() => {
    if (!picked) return;
    setPoint(picked);
    setValues((v) => (v ? { ...v, address: picked.address } : v));
    setErrors((e) => ({ ...e, address: undefined }));
    clearPicked();
  }, [picked, clearPicked]);

  // A new number is saved once the code screen has vouched for it.
  const verified = usePhoneChangeStore((s) => s.verified);
  const clearVerified = usePhoneChangeStore((s) => s.clear);
  const awaitingCode = useRef(false);
  useEffect(() => {
    clearVerified();
    return () => clearVerified();
  }, [clearVerified]);

  const saveMutation = useMutation({
    mutationFn: (body: BarberSettingsUpdate) => updateBarberProfile(body),
    onSuccess: async () => {
      invalidateBarberProfile(queryClient);
      // The profile tab reads the name and phone from the session.
      await refreshBarberProfile().catch(() => {});
      allowLeave();
      router.back();
    },
    onError: (error) => {
      // A day off cannot be set over visits; say which ones.
      const data = isAxiosError(error)
        ? (error.response?.data as { code?: string; conflicts?: { timestamp: string }[] } | undefined)
        : undefined;
      if (data?.code === 'DAYS_OFF_HAVE_BOOKINGS' && data.conflicts) {
        popup.error(
          t('barberSettings.daysOffBlockedTitle'),
          t('barberSettings.daysOffBlockedBody', { list: conflictDates(data.conflicts) }),
        );
        return;
      }
      // A number that already belongs to someone reads differently from a failure.
      popup.error(t(authErrorKey(error, saveErrorKey(error))));
    },
  });

  function onSave() {
    if (!values || !barber) return;
    const result = buildBarberUpdate(values, barber, point);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const body = result.body;
    if (body.phone) {
      if (verified?.phone !== body.phone) {
        awaitingCode.current = true;
        router.push({ pathname: '/verify-phone', params: { phone: body.phone } } as any);
        return;
      }
      body.verificationToken = verified.token;
    }
    saveMutation.mutate(body);
  }

  useEffect(() => {
    if (verified && awaitingCode.current) {
      awaitingCode.current = false;
      onSave();
    }
    // Runs when the code screen reports back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verified]);

  function change(name: TextField, text: string) {
    setValues((v) => (v ? { ...v, [name]: text } : v));
    setErrors((e) => ({ ...e, [name]: undefined }));
  }

  function errorFor(name: TextField) {
    const key = errors[name];
    return key ? t(key) : undefined;
  }

  function field(
    name: TextField,
    label: string,
    props: InputProps = {},
    mask?: (text: string) => string,
  ) {
    return (
      <Input
        label={label}
        value={values?.[name] ?? ''}
        onChangeText={(text) => change(name, mask ? mask(text) : text)}
        errorText={errorFor(name)}
        autoCorrect={false}
        testID={`barber-settings-${name}`}
        {...props}
      />
    );
  }

  const savedPoint = extractBarberCoordinate(barber?.location);
  const pointKept =
    !point && !!savedPoint && !!barber && !!values &&
    values.address.trim() !== settingsValuesFrom(barber).address;

  function openMap() {
    clearPicked();
    const start = point ?? savedPoint;
    router.push({
      pathname: '/location-picker',
      params: start
        ? { latitude: String(start.latitude), longitude: String(start.longitude) }
        : {},
    } as any);
  }

  return (
    <ScreenLayout>
      <ScreenHeader title={t('barberSettings.menuTitle')} />
      {!values ? (
        <View style={styles.center}>
          {meQuery.isError ? (
            <>
              <Text style={{ color: theme.colors.danger, marginBottom: 12 }}>
                {t(loadErrorKey(meQuery.error))}
              </Text>
              <Button label={t('common.retry')} onPress={() => meQuery.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={theme.colors.accent} />
          )}
        </View>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={32}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 16) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            // The phone and time pads have no "done" key; dragging closes them.
            keyboardDismissMode="on-drag"
          >
          <RevealFocusedContext.Provider value={reveal}>
            {field('firstName', t('profileEdit.firstName'))}
            {field('lastName', t('profileEdit.lastName'))}
            <PhoneInput
              label={t('profileEdit.phone')}
              value={values.phone}
              onChangeText={(digits) => change('phone', digits)}
              errorText={errorFor('phone')}
              testID="barber-settings-phone"
            />
            {field('address', t('signup.address'))}
            <Pressable
              onPress={openMap}
              style={styles.mapLink}
              accessibilityRole="button"
              testID="barber-settings-map"
            >
              <Icon name={point || savedPoint ? 'check' : 'pin'} size={16} color={theme.colors.accent} />
              <Text style={{ color: theme.colors.accent, fontSize: 13, fontWeight: '600' }}>
                {t(point || savedPoint ? 'signup.changePoint' : 'signup.pickOnMap')}
              </Text>
            </Pressable>
            {pointKept ? (
              <Text style={[styles.note, { color: theme.colors.muted }]}>
                {t('barberSettings.pointKept')}
              </Text>
            ) : null}

            <Text style={[styles.sectionTitle, { color: theme.colors.fg }]}>
              {t('barberSettings.hoursTitle')}
            </Text>
            <View style={styles.row}>
              <View style={styles.flex}>
                {field('opensAt', t('signup.opensAt'), { keyboardType: 'number-pad' }, maskTime)}
              </View>
              <View style={styles.flex}>
                {field('closesAt', t('signup.closesAt'), { keyboardType: 'number-pad' }, maskTime)}
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: theme.colors.fg }]}>
              {t('barberSettings.daysOffTitle')}
            </Text>
            <View style={styles.days} testID="barber-settings-days-off">
              {WEEK_ORDER.map((day) => {
                const off = values.daysOff.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => {
                      hapticSelection();
                      setValues((v) => (v ? { ...v, daysOff: toggleDayOff(v.daysOff, day) } : v));
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: off }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    style={[
                      styles.day,
                      {
                        backgroundColor: off ? theme.colors.fg : theme.colors.surface,
                        borderColor: off ? theme.colors.fg : theme.colors.border,
                      },
                    ]}
                    testID={`barber-settings-day-${day}`}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: off ? theme.colors.bg : theme.colors.fg }}>
                      {t(`weekday.short.${day}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.note, { color: theme.colors.muted }]}>{t('barberSettings.daysOffHint')}</Text>

            <Button
              fullWidth
              label={t('common.save')}
              onPress={onSave}
              loading={saveMutation.isPending}
              testID="barber-settings-save"
            />
          </RevealFocusedContext.Provider>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  mapLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -4,
    marginBottom: 12,
    paddingVertical: 4,
  },
  note: {
    marginBottom: 12,
    fontSize: 12,
  },
  sectionTitle: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  row: { flexDirection: 'row', gap: 12 },
  days: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  day: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
