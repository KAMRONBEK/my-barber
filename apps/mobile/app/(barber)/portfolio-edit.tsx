// Barber Portfolio Edit screen.
// Cover image, avatar, public profile fields, services editor, photo grid.

import React, { useEffect, useRef, useState } from 'react';
import { RevealFocusedContext } from '../../src/lib/revealContext';
import { useRevealFocused } from '../../src/hooks/useRevealFocused';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';
import { TapToDismiss } from '../../src/atoms/TapToDismiss';
import { popup } from '../../src/lib/popup';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ensurePhotoAccess } from '../../src/lib/photoAccess';
import * as ImageManipulator from 'expo-image-manipulator';
import { Text } from '../../src/atoms/Text';
import { Button } from '../../src/atoms/Button';
import { Avatar } from '../../src/atoms/Avatar';
import { Input } from '../../src/atoms/Input';
import { Icon } from '../../src/atoms/Icon';
import { ScreenHeader } from '../../src/molecules/ScreenHeader';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { useAuthStore } from '../../src/lib/auth';
import {
  hasIncompleteService,
  invalidateBarberProfile,
  removedServiceIds,
  saveErrorKey,
} from '../../src/lib/barberSettings';
import { refreshBarberProfile } from '../../src/lib/approval';
import {
  getBarberMe,
  getBarberServices,
  updateBarberServices,
  updateBarberProfile,
  uploadBarberPortfolioImages,
  uploadBarberAvatar,
  deleteBarberPortfolioImage,
  deleteBarberService,
  type ApiService,
} from '../../src/lib/api';
import type { AppTheme } from '../../src/lib/restyle';
import { photoSource } from '../../src/lib/photoSource';

export default function BarberPortfolioEditScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const { reveal, onScroll } = useRevealFocused(scrollRef);

  const barber = useAuthStore((s) => s.barber);
  const setBarber = useAuthStore((s) => s.setBarber);

  // Percentage width + aspectRatio on photoCell collapses to zero size on
  // this RN/Yoga version, so the cell size is computed from the window width
  // instead (matches styles.section's marginHorizontal:20 and
  // styles.photoGrid's gap:8, for a 3-column grid).
  const { width: windowWidth } = useWindowDimensions();
  const photoCellSize = (windowWidth - 20 * 2 - 8 * 2) / 3;

  const [title, setTitle] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [bio, setBio] = useState('');
  const [services, setServices] = useState<ApiService[]>([]);

  const servicesQuery = useQuery({
    queryKey: ['barber-services'],
    queryFn: getBarberServices,
    staleTime: 30 * 1000,
  });

  // Filled once: a later refetch must not overwrite what is being typed.
  const servicesLoadedRef = useRef(false);
  useEffect(() => {
    if (servicesQuery.data && !servicesLoadedRef.current) {
      servicesLoadedRef.current = true;
      setServices(servicesQuery.data);
    }
  }, [servicesQuery.data]);

  // Shares its query key with (barber)/(tabs)/profile.tsx and
  // (barber)/settings.tsx so an upload/delete here invalidates their cached
  // copy too.
  const barberMeQuery = useQuery({
    queryKey: ['barber', 'me'],
    queryFn: getBarberMe,
    staleTime: 60 * 1000,
  });
  const photos = barberMeQuery.data?.barber.images ?? [];

  // Photo URLs are short-lived S3 presigned URLs (see fileStorage.ts); an
  // expired one 403s silently in <Image>. Refetch once per slot to pick up a
  // freshly-signed URL instead of leaving a permanently blank tile — capped
  // to one retry per slot so a genuinely broken image doesn't refetch forever.
  const retriedPhotoSlotsRef = useRef<Set<number>>(new Set());
  const handlePhotoImageError = (idx: number) => {
    if (retriedPhotoSlotsRef.current.has(idx)) return;
    retriedPhotoSlotsRef.current.add(idx);
    barberMeQuery.refetch();
  };

  const profileLoadedRef = useRef(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  useEffect(() => {
    const saved = barberMeQuery.data?.barber;
    if (!saved || profileLoadedRef.current) return;
    profileLoadedRef.current = true;
    if (typeof saved.experienceYears === 'number') {
      setExperienceYears(String(saved.experienceYears));
    }
    setTitle(saved.title ?? '');
    setBio(saved.bio ?? '');
    setProfileLoaded(true);
  }, [barberMeQuery.data]);

  const onProfileChanged = () => invalidateBarberProfile(queryClient);
  const onPhotoError = () => popup.error(t('portfolioEdit.photoFailed'));

  const uploadPhotoMutation = useMutation({
    mutationFn: (base64DataUrl: string) =>
      uploadBarberPortfolioImages([base64DataUrl]),
    onSuccess: onProfileChanged,
    onError: onPhotoError,
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (base64DataUrl: string) => uploadBarberAvatar(base64DataUrl),
    onSuccess: async (url) => {
      if (url && barber) {
        await setBarber({ ...barber, avatar: url });
      }
      onProfileChanged();
    },
    onError: onPhotoError,
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (index: number) => deleteBarberPortfolioImage(index),
    onSuccess: onProfileChanged,
    onError: onPhotoError,
  });

  async function onAddPhoto() {
    if (!(await ensurePhotoAccess(t))) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    // Resize/compress before upload — same rationale as the client avatar
    // flow in profile-edit.tsx: raw photos can be several MB, well over the
    // API's JSON body limit once base64-encoded.
    const manipulated = await ImageManipulator.manipulateAsync(
      result.assets[0].uri,
      [{ resize: { width: 1080 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!manipulated.base64) return;

    uploadPhotoMutation.mutate(`data:image/jpeg;base64,${manipulated.base64}`);
  }

  async function onChangeAvatar() {
    if (!(await ensurePhotoAccess(t))) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    const manipulated = await ImageManipulator.manipulateAsync(
      result.assets[0].uri,
      [{ resize: { width: 512 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!manipulated.base64) return;

    uploadAvatarMutation.mutate(`data:image/jpeg;base64,${manipulated.base64}`);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      // The API wants the name on every save; it is edited on the contacts screen.
      const saved = barberMeQuery.data?.barber;
      await updateBarberProfile({
        firstName: saved?.firstName ?? barber?.firstName ?? '',
        lastName: saved?.lastName ?? barber?.lastName ?? '',
        experienceYears: experienceYears.trim() === '' ? undefined : Number(experienceYears),
        title: title.trim(),
        bio: bio.trim(),
      });
      for (const id of removedServiceIds(servicesQuery.data ?? [], services)) {
        await deleteBarberService(id);
      }
      if (services.length > 0) {
        const payload = services.map((s) => ({
          name: s.name.trim(),
          price: s.price,
          durationMinutes: s.durationMinutes ?? 30,
          isActive: s.isActive ?? true,
          // Must be carried through — omitting it makes updateBarberServices
          // generate a fresh id every save, which duplicates the service in
          // Firestore instead of updating the existing one in place.
          catalogServiceId: s.catalogServiceId,
        }));
        await updateBarberServices(payload);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['barber-services'] });
      onProfileChanged();
      // The profile tab reads the name from the session; offline can wait.
      await refreshBarberProfile().catch(() => {});
      leaveAllowedRef.current = true;
      router.back();
    },
    onError: (error) => {
      popup.error(t(saveErrorKey(error)));
    },
  });

  function onSave() {
    if (hasIncompleteService(services)) {
      popup.error(t('portfolioEdit.serviceIncomplete'));
    } else {
      saveMutation.mutate();
    }
  }

  function toggleServiceActive(index: number) {
    setServices((prev) =>
      prev.map((s, i) => (i === index ? { ...s, isActive: !s.isActive } : s))
    );
  }

  function updateServiceField(
    index: number,
    field: keyof ApiService,
    value: string | number
  ) {
    setServices((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  }

  function addService() {
    setServices((prev) => [
      ...prev,
      {
        id: `temp-${Date.now()}`,
        // Set here so a retried save updates this service instead of adding it twice.
        catalogServiceId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        barberId: barber?.id ?? '',
        name: '',
        price: 0,
        durationMinutes: 30,
        isActive: true,
      },
    ]);
  }

  function confirmRemoveService(index: number) {
    popup.confirm(t('portfolioEdit.removeServiceTitle'), t('portfolioEdit.removeServiceBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('portfolioEdit.removeService'), style: 'destructive', onPress: () => removeService(index) },
    ]);
  }

  function removeService(index: number) {
    setServices((prev) => prev.filter((_, i) => i !== index));
  }

  const isSaving = saveMutation.isPending;

  // The profile menu opens this screen on one part of it.
  const { section } = useLocalSearchParams<{ section?: string }>();
  const show = (name: 'profile' | 'services' | 'photos') => !section || section === name;
  const screenTitle =
    section === 'profile' || section === 'services' || section === 'photos'
      ? t(`portfolioEdit.sections.${section}`)
      : t('barber.portfolio');

  // Leaving with edits that were not saved asks first.
  const navigation = useNavigation();
  const savedMe = barberMeQuery.data?.barber;
  const dirty =
    profileLoaded &&
    ((savedMe?.title ?? '') !== title ||
      (savedMe?.bio ?? '') !== bio ||
      String(savedMe?.experienceYears ?? '') !== experienceYears ||
      (servicesQuery.data !== undefined &&
        JSON.stringify(servicesQuery.data) !== JSON.stringify(services)));
  const leaveAllowedRef = useRef(false);
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (!dirty || leaveAllowedRef.current) return;
      e.preventDefault();
      popup.confirm(t('portfolioEdit.discardTitle'), t('portfolioEdit.discardBody'), [
        { text: t('portfolioEdit.keepEditing'), style: 'cancel' },
        {
          text: t('portfolioEdit.discard'),
          style: 'destructive',
          onPress: () => navigation.dispatch(e.data.action),
        },
      ]);
    });
  }, [navigation, dirty, t]);

  return (
    <ScreenLayout>
      <ScreenHeader
        title={screenTitle}
        right={
          <Pressable
            onPress={onSave}
            // Saving before the profile arrives would blank its fields.
            disabled={isSaving || !profileLoaded}
            style={styles.headerBtn}
            accessibilityRole="button"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={theme.colors.accent} />
            ) : (
              <Text style={{ color: theme.colors.accent, fontSize: 15, fontWeight: '600' }}>
                {t('common.save')}
              </Text>
            )}
          </Pressable>
        }
      />

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 20) + 20,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <RevealFocusedContext.Provider value={reveal}>
        <TapToDismiss>
          {show('profile') && (
            <>
          {/* Cover — shows the same photo as the avatar below it (the app has
              no separate banner image; this is the barber's one public photo,
              also used as the hero image on their client-facing shop page). */}
          <View style={styles.coverWrap}>
            <Pressable
              onPress={onChangeAvatar}
              disabled={uploadAvatarMutation.isPending}
              style={[
                styles.cover,
                {
                  backgroundColor: theme.colors.surface2,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              {barber?.avatar ? (
                <Image
                  source={photoSource(barber.avatar)}
                  style={StyleSheet.absoluteFillObject}
                  contentFit="cover"
                  transition={150}
                />
              ) : (
                <Icon name="user" size={40} color={theme.colors.muted} />
              )}
              <View
                style={[
                  styles.coverOverlay,
                  { backgroundColor: `${theme.colors.bg}66` },
                ]}
              >
                <View
                  style={[
                    styles.coverEditBtn,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  {uploadAvatarMutation.isPending ? (
                    <ActivityIndicator size="small" color={theme.colors.fg} />
                  ) : (
                    <Icon name="camera" size={14} color={theme.colors.fg} />
                  )}
                </View>
              </View>
            </Pressable>

            {/* Avatar */}
            <View style={styles.avatarWrap}>
              <Pressable onPress={onChangeAvatar} disabled={uploadAvatarMutation.isPending}>
                <Avatar
                  size={88}
                  uri={barber?.avatar ?? undefined}
                  initials={`${barber?.firstName?.[0] ?? ''}${barber?.lastName?.[0] ?? ''}`}
                  ring
                />
                {uploadAvatarMutation.isPending ? (
                  <View style={[StyleSheet.absoluteFillObject, styles.avatarOverlay]}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                ) : null}
                <View
                  style={[
                    styles.avatarEdit,
                    {
                      backgroundColor: theme.colors.accent,
                      borderColor: theme.colors.surface,
                    },
                  ]}
                >
                  <Icon name="camera" size={12} color={theme.colors.onAccent} />
                </View>
              </Pressable>
            </View>
          </View>

            </>
          )}

          {show('profile') && (
            <>
          {/* Public profile */}
          <View style={styles.section}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '600',
                color: theme.colors.muted,
                letterSpacing: 1.2,
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              {t('portfolioEdit.publicProfile')}
            </Text>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Input
                label={t('portfolioEdit.title')}
                value={title}
                onChangeText={setTitle}
                placeholder={t('portfolioEdit.titlePlaceholder')}
              />
              <Input
                label={t('portfolioEdit.experienceYears')}
                value={experienceYears}
                onChangeText={(text) => setExperienceYears(text.replace(/[^0-9]/g, ''))}
                placeholder={t('portfolioEdit.experienceYearsPlaceholder')}
                keyboardType="number-pad"
              />
              <Input
                label={t('portfolioEdit.bio')}
                value={bio}
                onChangeText={setBio}
                placeholder={t('portfolioEdit.bioPlaceholder')}
                multiline
                numberOfLines={3}
                style={{ height: 80, paddingTop: 10, textAlignVertical: 'top' }}
              />
            </View>
          </View>

            </>
          )}

          {show('services') && (
            <>
          {/* Services */}
          <View style={styles.section}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '600',
                color: theme.colors.muted,
                letterSpacing: 1.2,
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              {t('barber.services')}
            </Text>

            {servicesQuery.isLoading ? (
              <ActivityIndicator color={theme.colors.accent} />
            ) : (
              <View style={{ gap: 10 }}>
                {services.map((svc, idx) => (
                  <View
                    key={svc.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginBottom: 10,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 15,
                          fontWeight: '600',
                          color: theme.colors.fg,
                        }}
                      >
                        {svc.name.trim() || t('portfolioEdit.newService')}
                      </Text>
                      <Switch
                        value={svc.isActive ?? true}
                        onValueChange={() => toggleServiceActive(idx)}
                        trackColor={{
                          false: theme.colors.border,
                          true: theme.colors.accent,
                        }}
                        thumbColor={theme.colors.surface}
                      />
                    </View>

                    <Input
                      label={t('portfolioEdit.serviceName')}
                      value={svc.name}
                      onChangeText={(v) => updateServiceField(idx, 'name', v)}
                      placeholder={t('portfolioEdit.serviceNamePlaceholder')}
                    />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Input
                          label={t('portfolioEdit.price')}
                          value={svc.price ? String(svc.price) : ''}
                          onChangeText={(v) =>
                            updateServiceField(idx, 'price', Number(v.replace(/\D/g, '')))
                          }
                          placeholder="0"
                          keyboardType="numeric"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Input
                          label={t('portfolioEdit.duration')}
                          value={
                            svc.durationMinutes ? String(svc.durationMinutes) : ''
                          }
                          onChangeText={(v) =>
                            updateServiceField(
                              idx,
                              'durationMinutes',
                              Number(v.replace(/\D/g, ''))
                            )
                          }
                          placeholder="30"
                          keyboardType="numeric"
                        />
                      </View>
                    </View>

                    <Pressable
                      onPress={() => confirmRemoveService(idx)}
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      accessibilityRole="button"
                    >
                      <Text
                        style={{
                          color: theme.colors.danger,
                          fontSize: 13,
                          fontWeight: '500',
                        }}
                      >
                        {t('portfolioEdit.removeService')}
                      </Text>
                    </Pressable>
                  </View>
                ))}

                <Button
                  label={t('portfolioEdit.addService')}
                  variant="secondary"
                  onPress={addService}
                  fullWidth
                />
              </View>
            )}
          </View>

            </>
          )}

          {show('photos') && (
            <>
          {/* Photo grid */}
          <View style={styles.section}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '600',
                color: theme.colors.muted,
                letterSpacing: 1.2,
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              {t('portfolioEdit.photos')}
            </Text>

            <View style={styles.photoGrid}>
              {photos.map((uri, idx) => {
                const isDeleting =
                  deletePhotoMutation.isPending &&
                  deletePhotoMutation.variables === idx;
                return (
                  <View
                    key={uri}
                    style={[
                      styles.photoCell,
                      {
                        width: photoCellSize,
                        height: photoCellSize,
                        backgroundColor: theme.colors.surface2,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <Image
                      source={photoSource(uri)}
                      style={styles.photoImage}
                      contentFit="cover"
                      transition={120}
                      onError={() => handlePhotoImageError(idx)}
                    />
                    {isDeleting ? (
                      <View style={[StyleSheet.absoluteFillObject, styles.photoOverlay]}>
                        <ActivityIndicator size="small" color="#fff" />
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => deletePhotoMutation.mutate(idx)}
                        disabled={deletePhotoMutation.isPending}
                        style={[
                          styles.photoDelete,
                          { backgroundColor: theme.colors.danger },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={t('portfolioEdit.removePhoto')}
                      >
                        <Icon name="x" size={10} color="#fff" />
                      </Pressable>
                    )}
                  </View>
                );
              })}

              <Pressable
                onPress={onAddPhoto}
                disabled={uploadPhotoMutation.isPending}
                style={[
                  styles.photoCell,
                  {
                    width: photoCellSize,
                    height: photoCellSize,
                    backgroundColor: theme.colors.surface2,
                    borderColor: theme.colors.border,
                    borderStyle: 'dashed',
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t('portfolioEdit.addPhoto')}
              >
                {uploadPhotoMutation.isPending ? (
                  <ActivityIndicator size="small" color={theme.colors.accent} />
                ) : (
                  <Icon name="plus" size={20} color={theme.colors.muted} />
                )}
              </Pressable>
            </View>
          </View>
            </>
          )}
        </TapToDismiss>
        </RevealFocusedContext.Provider>
      </ScrollView>

      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  coverWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  cover: {
    width: '100%',
    height: 160,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  coverOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: 12,
  },
  coverEditBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarWrap: {
    marginTop: -44,
    alignItems: 'center',
  },
  avatarEdit: {
    position: 'absolute',
    bottom: 0,
    right: -4,
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlay: {
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
  },
  card: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dragHandle: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginRight: 8,
  },
  dragDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#999',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoCell: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoOverlay: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoDelete: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
