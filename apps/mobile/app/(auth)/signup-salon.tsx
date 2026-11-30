// Barber sign-up, second screen: the shop. The point on the map is required,
// because clients find the barber by it.

import React, { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Icon } from '../../src/atoms/Icon';
import { PressableScale } from '../../src/atoms/PressableScale';
import { Text } from '../../src/atoms/Text';
import { SignupField } from '../../src/molecules/SignupField';
import { SignupStep } from '../../src/templates/SignupStep';
import { hapticSelection } from '../../src/lib/haptics';
import { useLocationPickerStore } from '../../src/lib/locationPicker';
import { barberStepErrors, type SignupField as FieldName } from '../../src/lib/signupForm';
import { useSignupDraftStore } from '../../src/lib/signupDraft';
import { useSignupFields } from '../../src/lib/useSignupFields';
import type { AppTheme } from '../../src/lib/restyle';

const ORDER: FieldName[] = ['address'];

export default function SignupSalonScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const point = useSignupDraftStore((s) => s.point);
  const setPoint = useSignupDraftStore((s) => s.setPoint);
  const picked = useLocationPickerStore((s) => s.result);
  const clearPicked = useLocationPickerStore((s) => s.clear);
  const { values, errors, invalid, scrollRef, bind, showErrors, clearError } =
    useSignupFields(ORDER);
  const [failure, setFailure] = useState<string | null>(null);

  // The map screen hands its result back through the picker store.
  useEffect(() => {
    if (!picked) return;
    setPoint(picked);
    clearError('address');
    clearPicked();
  }, [picked, setPoint, clearError, clearPicked]);

  function openMap() {
    Keyboard.dismiss();
    hapticSelection();
    clearPicked();
    router.push({
      pathname: '/location-picker',
      params: point ? { latitude: String(point.latitude), longitude: String(point.longitude) } : {},
    } as any);
  }

  function onContinue() {
    const found = barberStepErrors('salon', values, point);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      setFailure(t(found.address ?? 'signup.errors.checkFields'));
      return;
    }
    setFailure(null);
    Keyboard.dismiss();
    router.push('/(auth)/signup-hours' as any);
  }

  const missing = !point && !!errors.address;

  return (
    <SignupStep
      step={2}
      total={4}
      scrollRef={scrollRef}
      title={t('signup.salonTitle')}
      body={t('signup.salonBody')}
      failure={invalid ? failure : null}
      onContinue={onContinue}
      testID="signup-salon-continue"
    >
      <PressableScale
        onPress={openMap}
        containerStyle={styles.mapCardWrap}
        style={[
          styles.mapCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: missing
              ? theme.colors.danger
              : point
                ? theme.colors.success
                : theme.colors.border,
          },
        ]}
        accessibilityRole="button"
        testID="signup-pick-location"
      >
        <View style={[styles.mapIcon, { backgroundColor: theme.colors.surface2 }]}>
          <Icon
            name={point ? 'check' : 'pin'}
            size={22}
            color={point ? theme.colors.success : theme.colors.accent}
          />
        </View>
        <Text style={[styles.mapLabel, { color: theme.colors.fg }]}>
          {t(point ? 'signup.changePoint' : 'signup.pickOnMap')}
        </Text>
        <Icon name="chevron-right" size={18} color={theme.colors.muted} />
      </PressableScale>

      {point ? (
        <Animated.View entering={FadeIn.duration(260)}>
          <SignupField
            {...bind('address')}
            label={t('signup.address')}
            returnKeyType="done"
            onSubmitEditing={onContinue}
            testID="signup-address"
          />
        </Animated.View>
      ) : null}
    </SignupStep>
  );
}

const styles = StyleSheet.create({
  mapCardWrap: { marginBottom: 18 },
  mapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  mapIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
});
