// Barber sign-up, third screen: working hours, then the application is
// complete and only the password is left.

import React, { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SignupField } from '../../src/molecules/SignupField';
import { SignupStep } from '../../src/templates/SignupStep';
import {
  barberStepErrors,
  buildBarberSignup,
  maskTime,
  type SignupField as FieldName,
} from '../../src/lib/signupForm';
import { useSignupDraftStore } from '../../src/lib/signupDraft';
import { useSignupFields } from '../../src/lib/useSignupFields';

const ORDER: FieldName[] = ['opensAt', 'closesAt'];

export default function SignupHoursScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const point = useSignupDraftStore((s) => s.point);
  const setDraft = useSignupDraftStore((s) => s.setDraft);
  const { values, invalid, scrollRef, bind, focus, showErrors } = useSignupFields(ORDER);
  const [failure, setFailure] = useState<string | null>(null);

  function onContinue() {
    const found = barberStepErrors('hours', values, point);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      setFailure(t('signup.errors.checkFields'));
      return;
    }
    const form = buildBarberSignup(values, point);
    if (!form.ok) {
      // An earlier screen is incomplete, e.g. the app was reopened here.
      router.dismissTo('/(auth)/signup' as any);
      return;
    }
    setFailure(null);
    Keyboard.dismiss();
    setDraft({ role: 'barber', body: form.body });
    router.push('/(auth)/signup-password' as any);
  }

  return (
    <SignupStep
      step={3}
      total={4}
      scrollRef={scrollRef}
      title={t('signup.hoursTitle')}
      body={t('signup.hoursBody')}
      failure={invalid ? failure : null}
      onContinue={onContinue}
      testID="signup-hours-continue"
    >
      <View style={styles.row}>
        <SignupField
          {...bind('opensAt', maskTime)}
          // Four digits are a whole time: move to closing.
          onChangeText={(text) => {
            bind('opensAt', maskTime).onChangeText(text);
            if (maskTime(text).length === 5) focus('closesAt');
          }}
          containerStyle={styles.cell}
          label={t('signup.opensAt')}
          keyboardType="number-pad"
          selectTextOnFocus
          testID="signup-opensAt"
        />
        <SignupField
          {...bind('closesAt', maskTime)}
          containerStyle={styles.cell}
          label={t('signup.closesAt')}
          keyboardType="number-pad"
          selectTextOnFocus
          testID="signup-closesAt"
        />
      </View>
    </SignupStep>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  cell: { flex: 1 },
});
