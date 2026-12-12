// The code that proves a NEW phone number is the person's, asked before a
// profile with a changed number is saved. The result goes back through
// usePhoneChangeStore; the editor that opened this screen finishes the save.

import React, { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../src/atoms/Text';
import { Button } from '../src/atoms/Button';
import { OtpInput } from '../src/molecules/OtpInput';
import { ScreenHeader } from '../src/molecules/ScreenHeader';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import { formatPhone } from '../src/lib/phone';
import { usePhoneChangeStore } from '../src/lib/phoneChange';
import { OTP_LENGTH, useOtpCode } from '../src/lib/useOtpCode';
import type { AppTheme } from '../src/lib/restyle';

export default function VerifyPhoneScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const { phone = '' } = useLocalSearchParams<{ phone?: string }>();
  const setVerified = usePhoneChangeStore((s) => s.setVerified);

  const onVerified = useCallback(
    (token: string) => {
      setVerified({ phone, token });
      router.back();
    },
    [phone, setVerified, router],
  );
  const otp = useOtpCode(phone, onVerified);

  return (
    <ScreenLayout>
      <ScreenHeader title={t('otp.title')} />
      <View style={styles.body}>
        <Text style={{ color: theme.colors.muted, fontSize: 15, lineHeight: 21, marginBottom: 20 }}>
          {t(otp.sent ? 'otp.body' : 'otp.bodyUnsent', { phone: formatPhone(phone) })}
        </Text>
        <OtpInput
          value={otp.code}
          onChange={otp.onChange}
          seconds={otp.seconds}
          onResend={() => void otp.send()}
          inputRef={otp.inputRef}
          error={!!otp.failure}
        />
        {otp.failure ? (
          <Text
            style={{ color: theme.colors.danger, fontSize: 13, marginTop: 12 }}
            accessibilityRole="alert"
          >
            {otp.failure}
          </Text>
        ) : null}
        <View style={{ marginTop: 24 }}>
          <Button
            fullWidth
            label={t('otp.confirm')}
            onPress={() => void otp.verify(otp.code)}
            disabled={otp.code.length !== OTP_LENGTH}
            loading={otp.checking}
            testID="verify-phone-submit"
          />
        </View>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 16 },
});
