// The barber's contact details, address and working hours.

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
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
import {
  buildBarberUpdate,
  invalidateBarberProfile,
  saveErrorKey,
  settingsValuesFrom,
  type BarberSettingsErrors,
  type BarberSettingsUpdate,
  type BarberSettingsValues,
} from '../../src/lib/barberSettings';
import { useLocationPickerStore, type PickedLocation } from '../../src/lib/locationPicker';
import { usePhoneChangeStore } from '../../src/lib/phoneChange';
import { extractBarberCoordinate } from '../../src/lib/maps';
import { maskTime } from '../../src/lib/signupForm';
import type { AppTheme } from '../../src/lib/restyle';

export default function BarberSettingsScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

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
      router.back();
    },
    onError: (error) => {
      // A number that already belongs to someone reads differently from a failure.
      Alert.alert(t('common.error'), t(authErrorKey(error, saveErrorKey(error))));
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

  function change(name: keyof BarberSettingsValues, text: string) {
    setValues((v) => (v ? { ...v, [name]: text } : v));
    setErrors((e) => ({ ...e, [name]: undefined }));
  }

  function errorFor(name: keyof BarberSettingsValues) {
    const key = errors[name];
    return key ? t(key) : undefined;
  }

  function field(
    name: keyof BarberSettingsValues,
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
                {t('common.error')}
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
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 16) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            // The phone and time pads have no "done" key; dragging closes them.
            keyboardDismissMode="on-drag"
          >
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

            <Button
              fullWidth
              label={t('common.save')}
              onPress={onSave}
              loading={saveMutation.isPending}
              testID="barber-settings-save"
            />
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
});
