// Profile Edit screen. Fetches current user via GET /client/getMe.
// PUT /client/update with changed fields on Save.

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { TapToDismiss } from '../src/atoms/TapToDismiss';
import { useQuery } from '@tanstack/react-query';
import { loadErrorKey } from '../src/lib/loadError';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { ensurePhotoAccess } from '../src/lib/photoAccess';
import * as ImageManipulator from 'expo-image-manipulator';
import { Text } from '../src/atoms/Text';
import { Input } from '../src/atoms/Input';
import { PhoneInput } from '../src/molecules/PhoneInput';
import { isPhoneUsername, localFromPhone, phoneFromLocal } from '../src/lib/phone';
import { usePhoneChangeStore } from '../src/lib/phoneChange';
import { Button } from '../src/atoms/Button';
import { Icon } from '../src/atoms/Icon';
import { Avatar } from '../src/atoms/Avatar';
import { ScreenHeader } from '../src/molecules/ScreenHeader';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import { getMe, api, uploadClientAvatar } from '../src/lib/api';
import { useAuthStore } from '../src/lib/auth';
import { queryKeys, STALE } from '../src/lib/query';
import { authErrorKey } from '../src/lib/authErrors';
import type { AppTheme } from '../src/lib/restyle';

export default function ProfileEditScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const setClient = useAuthStore((s) => s.setClient);

  const { data: profile, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.me,
    queryFn: getMe,
    staleTime: STALE.me,
    enabled: !!useAuthStore.getState().token,
  });

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  // A number outside Uzbekistan cannot use the +998 field.
  const foreignPhone = !!profile?.phone && localFromPhone(profile.phone) === null;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Pre-fill form when profile data arrives
  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName ?? '');
      setLastName(profile.lastName ?? '');
      setUsername(profile.username ?? '');
      setPhone(localFromPhone(profile.phone ?? '') ?? profile.phone ?? '');
    }
  }, [profile]);

  function errorMessage(err: unknown): string {
    const serverMessage =
      isAxiosError<{ error?: string }>(err) && err.response?.data?.error
        ? err.response.data.error
        : null;
    const known = authErrorKey(err, '');
    return known ? t(known) : (serverMessage ?? t('common.error'));
  }

  // A new number is saved once the code screen has vouched for it.
  const verified = usePhoneChangeStore((s) => s.verified);
  const clearVerified = usePhoneChangeStore((s) => s.clear);
  const awaitingCode = useRef(false);
  useEffect(() => {
    clearVerified();
    return () => clearVerified();
  }, [clearVerified]);
  useEffect(() => {
    if (verified && awaitingCode.current) {
      awaitingCode.current = false;
      void onSave();
    }
    // Runs when the code screen reports back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verified]);

  async function onSave() {
    const fullPhone = foreignPhone ? phone : phoneFromLocal(phone);
    if (!fullPhone) {
      setSaveError(t('signup.errors.phone'));
      return;
    }
    const savedPhone = profile?.phone ?? '';
    const changed = fullPhone !== savedPhone;
    if (changed && verified?.phone !== fullPhone) {
      awaitingCode.current = true;
      router.push({ pathname: '/verify-phone', params: { phone: fullPhone } } as any);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      // Username changes require a password confirmation and go through
      // /client/update-credentials, not this endpoint — the field here is
      // display-only.
      await api.put('/client/update', {
        firstName,
        lastName,
        phone: fullPhone,
        ...(changed && verified ? { verificationToken: verified.token } : {}),
      });
      const fresh = await refetch();
      if (fresh.data) {
        await setClient(fresh.data);
      }
      router.back();
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function onChangePhoto() {
    if (!(await ensurePhotoAccess(t))) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    setSaveError(null);
    setUploadingAvatar(true);
    // Resize/compress before upload — source photos can be several MB, well
    // over the API's 4MB JSON body limit once base64-encoded.
    setAvatarUri(result.assets[0].uri);
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 512 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (!manipulated.base64) {
        throw new Error('Image processing failed');
      }
      const uploadedUrl = await uploadClientAvatar(
        `data:image/jpeg;base64,${manipulated.base64}`,
      );
      const fresh = await refetch();
      if (fresh.data) {
        await setClient(fresh.data);
      }
      setAvatarUri(uploadedUrl ?? null);
    } catch (err) {
      setAvatarUri(null);
      setSaveError(errorMessage(err));
    } finally {
      setUploadingAvatar(false);
    }
  }

  return (
    <ScreenLayout>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScreenHeader title={t('profileEdit.title')} />

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.colors.accent} />
          </View>
        ) : isError ? (
          <View style={styles.center}>
            <Text style={{ color: theme.colors.danger }}>{t(loadErrorKey(error))}</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <TapToDismiss>
              {/* Avatar circle with camera overlay */}
              <View style={styles.avatarWrap}>
                <Pressable onPress={onChangePhoto} disabled={uploadingAvatar}>
                  <Avatar
                    size={88}
                    uri={avatarUri ?? profile?.avatar ?? undefined}
                    initials={`${firstName[0] ?? ''}${lastName[0] ?? ''}`}
                    ring
                  />
                  {uploadingAvatar ? (
                    <View style={[StyleSheet.absoluteFillObject, styles.avatarOverlay]}>
                      <ActivityIndicator color="#fff" />
                    </View>
                  ) : null}
                  <View
                    style={[
                      styles.cameraBtn,
                      { backgroundColor: theme.colors.accent },
                    ]}
                  >
                    <Icon name="camera" size={14} color={theme.colors.onAccent} />
                  </View>
                </Pressable>
                <Pressable
                  style={{ marginTop: 14 }}
                  hitSlop={8}
                  onPress={onChangePhoto}
                  disabled={uploadingAvatar}
                >
                  <Text
                    style={{
                      color: theme.colors.accent,
                      fontSize: 15,
                      fontWeight: '600',
                      letterSpacing: -0.1,
                      textAlign: 'center',
                    }}
                  >
                    {t('profileEdit.changePhoto')}
                  </Text>
                </Pressable>
              </View>

              {/* Form fields */}
              <View style={styles.form}>
                <Input
                  label={t('profileEdit.firstName')}
                  value={firstName}
                  onChangeText={setFirstName}
                  textContentType="givenName"
                  testID="edit-firstName"
                />
                <Input
                  label={t('profileEdit.lastName')}
                  value={lastName}
                  onChangeText={setLastName}
                  textContentType="familyName"
                  testID="edit-lastName"
                />
                {/* A phone username is the phone field below. */}
                {!isPhoneUsername(username) && (
                  <Input
                    label={t('profileEdit.username')}
                    value={username}
                    editable={false}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="username"
                    testID="edit-username"
                    style={{ opacity: 0.6 }}
                  />
                )}
                {foreignPhone ? (
                  <Input
                    label={t('profileEdit.phone')}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    testID="edit-phone"
                  />
                ) : (
                  <PhoneInput
                    label={t('profileEdit.phone')}
                    value={phone}
                    onChangeText={setPhone}
                    testID="edit-phone"
                  />
                )}
              </View>

              {saveError ? (
                <Text
                  style={{
                    color: theme.colors.danger,
                    fontSize: 13,
                    textAlign: 'center',
                    marginBottom: 8,
                    paddingHorizontal: 24,
                  }}
                >
                  {saveError}
                </Text>
              ) : null}

              <View style={styles.foot}>
                <Button
                  fullWidth
                  label={saving ? t('common.loading') : t('common.save')}
                  onPress={onSave}
                  disabled={saving}
                  loading={saving}
                  testID="edit-save"
                />
              </View>
            </TapToDismiss>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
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
  scroll: {
    paddingBottom: 40,
  },
  avatarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 20,
    paddingBottom: 24,
  },
  avatarOverlay: {
    borderRadius: 44,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  form: {
    paddingHorizontal: 24,
    gap: 4,
  },
  foot: {
    padding: 24,
    paddingTop: 20,
  },
});
