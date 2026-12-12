// Search / All Barbers screen. Large display title, horizontally scrollable
// filter chips, result count, and BarberCard with open/closed badge + heart.

import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useScrollToTop } from '@react-navigation/native';
import { TapToDismiss } from '../../src/atoms/TapToDismiss';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text } from '../../src/atoms/Text';
import { Icon } from '../../src/atoms/Icon';
import { BarberListRow } from '../../src/molecules/BarberListRow';
import { BarberSkeletons } from '../../src/molecules/BarberSkeletons';
import { Skeleton } from '../../src/atoms/Skeleton';
import { ScreenLayout } from '../../src/templates/ScreenLayout';
import { getBarbers, type ApiBarberFull } from '../../src/lib/api';
import { kmTo, listBarbers, type BarberFilter } from '../../src/lib/barberList';
import { useUserCoordinate } from '../../src/lib/useUserCoordinate';
import { useFavoriteBarbers } from '../../src/hooks/useFavoriteBarbers';
import { queryKeys, STALE } from '../../src/lib/query';
import type { AppTheme } from '../../src/lib/restyle';

const FILTER_KEYS: BarberFilter[] = ['all', 'rating', 'distance', 'open'];
const FILTER_LABELS: Record<BarberFilter, string> = {
  all: 'search.filterAll',
  rating: 'search.filterRating',
  distance: 'search.filterDistance',
  open: 'search.filterOpen',
};

export default function SearchScreen({ header }: { header?: React.ReactNode }) {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<BarberFilter>('all');
  const { favoriteIds, toggleFavorite } = useFavoriteBarbers();
  const { coordinate, request } = useUserCoordinate();

  const barbersQuery = useQuery({
    queryKey: queryKeys.barbers,
    queryFn: () => getBarbers(0, 50),
    staleTime: STALE.banner,
  });

  const barbers = listBarbers(barbersQuery.data ?? [], {
    query,
    filter: activeFilter,
    user: coordinate,
  });

  // A new filter or search shows its results from the top.
  const listRef = useRef<FlatList<ApiBarberFull>>(null);
  useScrollToTop(listRef);
  const showFromTop = () => listRef.current?.scrollToOffset({ offset: 0, animated: false });
  // The distance order only applies once the position arrives.
  const sortedByDistance = activeFilter === 'distance' && coordinate !== null;
  useEffect(() => {
    if (sortedByDistance) showFromTop();
  }, [sortedByDistance]);

  // The chosen filter is brought into view if it sits past the edge.
  const chipsRef = useRef<ScrollView>(null);
  const chipOffsets = useRef<Partial<Record<BarberFilter, number>>>({});

  function selectFilter(key: BarberFilter) {
    showFromTop();
    chipsRef.current?.scrollTo({
      x: Math.max(0, (chipOffsets.current[key] ?? 0) - 20),
      animated: true,
    });
    setActiveFilter(key);
    // Sorting by distance needs the user's position.
    if (key === 'distance' && !coordinate) void request();
  }

  return (
    <ScreenLayout>
      {header}
      {/* Display title header */}
      <View style={styles.titleWrap}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 32,
                fontWeight: '700',
                color: theme.colors.fg,
                letterSpacing: -0.8,
              }}
            >
              {t('search.title')}
            </Text>
            <Text
              style={{
                marginTop: 4,
                fontSize: 14,
                color: theme.colors.muted,
              }}
            >
              {t('search.subtitle')}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/barbers-map' as any)}
            style={[
              styles.mapBtn,
              {
                backgroundColor: theme.colors.surface2,
                borderColor: theme.colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('search.mapView')}
          >
            <Icon name="map" size={18} color={theme.colors.fg} />
          </Pressable>
        </View>
      </View>

      {/* Search bar */}
      <View
        style={[
          styles.searchWrap,
          {
            backgroundColor: theme.colors.surface2,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Icon name="search" size={16} color={theme.colors.muted2} />
        <TextInput
          value={query}
          onChangeText={(text) => {
            showFromTop();
            setQuery(text);
          }}
          placeholder={t('tabs.search')}
          placeholderTextColor={theme.colors.muted2}
          style={[
            styles.searchInput,
            { color: theme.colors.fg },
          ]}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          testID="search-input"
        />
      </View>

      {/* Filter chips */}
      <ScrollView
        ref={chipsRef}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={styles.chipScroll}
      >
        {FILTER_KEYS.map((key) => {
          const isActive = activeFilter === key;
          return (
            <Pressable
              key={key}
              onPress={() => selectFilter(key)}
              onLayout={(event) => {
                chipOffsets.current[key] = event.nativeEvent.layout.x;
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: isActive
                    ? theme.colors.fg
                    : theme.colors.surface2,
                  borderColor: isActive
                    ? theme.colors.fg
                    : theme.colors.border,
                },
              ]}
              accessibilityRole="button"
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: isActive ? theme.colors.bg : theme.colors.fg,
                }}
              >
                {t(FILTER_LABELS[key])}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {activeFilter === 'distance' && !coordinate ? (
        <Text style={{ paddingHorizontal: 20, paddingBottom: 6, fontSize: 12, color: theme.colors.muted }}>
          {t('search.locationNeeded')}
        </Text>
      ) : null}

      {/* Result count; its line is held while the list loads */}
      {barbersQuery.isLoading ? (
        <Skeleton style={styles.countSkeleton} />
      ) : barbers.length > 0 ? (
        <Text
          style={{
            paddingHorizontal: 20,
            paddingBottom: 8,
            fontSize: 13,
            color: theme.colors.muted,
            fontWeight: '500',
          }}
        >
          {t('search.resultCount', { count: barbers.length })}
        </Text>
      ) : null}

      {/* Only the rows on screen are drawn; a keyed wrapper fades the list in once it has loaded. */}
      <Animated.View
        key={barbersQuery.isLoading ? 'loading' : 'loaded'}
        entering={FadeIn.duration(220)}
        style={styles.listWrap}
      >
        <FlatList
          ref={listRef}
          data={barbersQuery.isLoading ? [] : barbers}
          keyExtractor={(b) => b.id}
          renderItem={({ item: b }) => (
            <BarberListRow
              barber={b}
              distanceKm={kmTo(b, coordinate)}
              isSaved={favoriteIds.has(b.id)}
              onPress={() => router.push(`/barber/${b.id}`)}
              onToggleSave={() => toggleFavorite(b.id)}
            />
          )}
          ItemSeparatorComponent={RowGap}
          ListEmptyComponent={
            <TapToDismiss>
              {barbersQuery.isLoading ? (
                <BarberSkeletons count={4} variant="row" />
              ) : (
                <Text style={{ color: theme.colors.muted }}>{t('search.noResults')}</Text>
              )}
            </TapToDismiss>
          }
          contentContainerStyle={[styles.scroll, { backgroundColor: theme.colors.bg }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews
        />
      </Animated.View>
    </ScreenLayout>
  );
}

const RowGap: React.FC = () => <View style={{ height: 12 }} />;

const styles = StyleSheet.create({
  listWrap: {
    flex: 1,
  },
  titleWrap: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  mapBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    marginLeft: 12,
  },
  searchWrap: {
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  chipScroll: {
    flexGrow: 0,
    // A long list below would otherwise squash the row and cut the labels.
    flexShrink: 0,
    marginBottom: 4,
  },
  chips: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  list: {
    gap: 12,
  },
  // The size of the result count line.
  countSkeleton: {
    width: 96,
    height: 12,
    marginHorizontal: 20,
    marginTop: 3,
    marginBottom: 9,
  },
});
