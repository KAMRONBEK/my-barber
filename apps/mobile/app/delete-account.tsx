// Account deletion. Both roles reach it from their profile. The password
// confirms it; on success the person is signed out and lands on the start
// screens.

import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { TapToDismiss } from '../src/atoms/TapToDismiss';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Text } from '../src/atoms/Text';
import { Input } from '../src/atoms/Input';
import { Button } from '../src/atoms/Button';
import { ScreenHeader } from '../src/molecules/ScreenHeader';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import { deleteAccount } from '../src/lib/api';
import { useAuthStore } from '../src/lib/auth';
import { authErrorKey } from '../src/lib/authErrors';
import type { AppTheme } from '../src/lib/restyle';

export default function DeleteAccountScreen() {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.role);
  const signOut = useAuthStore((s) => s.signOut);

  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount(password);
      await signOut();
    } catch (err) {
      const wrongPassword = isAxiosError(err) && err.response?.status === 401;
      const known = authErrorKey(err, '');
      setError(wrongPassword ? t('deleteAccount.wrongPassword') : known ? t(known) : t('deleteAccount.failed'));
      setDeleting(false);
    }
  }

  return (
    <ScreenLayout>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScreenHeader title={t('deleteAccount.title')} />
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <TapToDismiss>
            <Text style={[styles.warning, { color: theme.colors.danger }]}>
              {t('deleteAccount.warning')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.fg }]}>
              {t(role === 'barber' ? 'deleteAccount.barberList' : 'deleteAccount.clientList')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.muted }]}>{t('deleteAccount.kept')}</Text>

            <View style={styles.form}>
              <Input
                label={t('deleteAccount.password')}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setError(null);
                }}
                secureTextEntry
                revealable
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                errorText={error ?? undefined}
                testID="delete-account-password"
              />
              <Button
                label={t('deleteAccount.confirm')}
                variant="destructive"
                onPress={onDelete}
                loading={deleting}
                disabled={!password || deleting}
                testID="delete-account-confirm"
              />
            </View>
          </TapToDismiss>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  warning: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 22 },
  form: { marginTop: 14, gap: 16 },
});
