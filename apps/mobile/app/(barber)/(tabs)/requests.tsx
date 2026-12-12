import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  Pressable,
} from 'react-native';
import { Pager } from '../../../src/molecules/Pager';
import { useTabScrollTop } from '../../../src/hooks/useTabScrollTop';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { Text } from '../../../src/atoms/Text';
import { BarberBookingActions } from '../../../src/molecules/BarberBookingActions';
import { CallClientButton } from '../../../src/molecules/CallClientButton';
import { ScreenLayout } from '../../../src/templates/ScreenLayout';
import { getBarberRequests } from '../../../src/lib/api';
import {
  BARBER_TAB_BAR_PILL_HEIGHT,
  BARBER_TAB_BAR_BOTTOM_OFFSET,
} from '../../../src/navigation/BarberTabBar';
import type { AppTheme } from '../../../src/lib/restyle';
import { serviceMinutes } from '../../../src/lib/duration';
import {
  formatDayMonth,
  formatDurationMinutes,
  formatTimeOfDay,
  formatUZS,
  formatWeekdayShort,
} from '../../../src/lib/format';

type FilterTab = 'incoming' | 'declined';
const TAB_ORDER: readonly FilterTab[] = ['incoming', 'declined'];

export default function BarberRequestsScreen() {
  const theme = useTheme<AppTheme>();
  const tabScroll = useTabScrollTop();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<FilterTab>('incoming');

  const tabBarPadding =
    BARBER_TAB_BAR_PILL_HEIGHT +
    Math.max(insets.bottom, BARBER_TAB_BAR_BOTTOM_OFFSET) +
    8;

  const bookingsQuery = useQuery({
    queryKey: ['barber-bookings', 'requests'],
    queryFn: getBarberRequests,
    staleTime: 30_000,
  });

  // Opening the tab always asks the server: a request may have come in since.
  const { refetch } = bookingsQuery;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const bookings = bookingsQuery.data ?? [];

  const incomingCount = bookings.filter(
    (b) => b.status === 'pending_confirmation',
  ).length;

  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'incoming', label: t('requests.incoming') },
    { key: 'declined', label: t('requests.declined') },
  ];

  // The nearest visit first; declined ones the other way round, newest on top.
  const renderTab = (tab: FilterTab) => {
    const filtered = bookings
      .filter((b) => (tab === 'incoming' ? b.status === 'pending_confirmation' : b.status === 'declined'))
      .sort((x, y) => {
        const diff = new Date(x.timestamp).getTime() - new Date(y.timestamp).getTime();
        return tab === 'incoming' ? diff : -diff;
      });
    return (
        <ScrollView
          // A swipe between the tabs is not also read as a scroll (iOS locks the first axis).
          directionalLockEnabled
          ref={tab === activeTab ? tabScroll : undefined}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: tabBarPadding }}
          refreshControl={
            <RefreshControl
              refreshing={bookingsQuery.isRefetching}
              onRefresh={() => void bookingsQuery.refetch()}
              tintColor={theme.colors.muted}
            />
          }
        >
          {/* Request list */}
          <View style={styles.list}>
            {filtered.length === 0 && (
              <View style={{ alignItems: 'center', marginTop: 40 }}>
                <Text style={{ color: theme.colors.muted, fontSize: 14 }}>
                  {t('requests.empty')}
                </Text>
              </View>
            )}
            {filtered.map((b) => {
              const clientName = `${b.clientFirstName} ${b.clientLastName}`;
              const serviceNames =
                b.services?.map((s) => s.name).join(' + ') ?? '';
              const totalPrice =
                b.services?.reduce((s, svc) => s + svc.price, 0) ?? 0;
              const duration =
                serviceMinutes(b.services);
              const date = new Date(b.timestamp);
              const dateStr = `${formatWeekdayShort(date)}, ${formatDayMonth(date)}`;
              const timeStr = formatTimeOfDay(date);

              return (
                <View
                  key={b.bookingId}
                  style={[
                    styles.card,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  {/* Head */}
                  <View style={styles.cardHead}>
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: theme.colors.surface2,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '700',
                          color: theme.colors.fg,
                        }}
                      >
                        {clientName.charAt(0)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 15,
                            fontWeight: '600',
                            color: theme.colors.fg,
                          }}
                        >
                          {clientName}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '600',
                        color: theme.colors.fg,
                      }}
                    >
                      {formatUZS(totalPrice)}
                    </Text>
                  </View>

                  {/* Body */}
                  <View
                    style={[
                      styles.cardBody,
                      {
                        backgroundColor: theme.colors.surface2,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={styles.cardRow}>
                      <Text style={{ fontSize: 13, color: theme.colors.muted }}>
                        {t('requests.service')}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '500',
                          color: theme.colors.fg,
                        }}
                      >
                        {serviceNames}
                      </Text>
                    </View>
                    <View style={styles.cardRow}>
                      <Text style={{ fontSize: 13, color: theme.colors.muted }}>
                        {t('requests.when')}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '500',
                          color: theme.colors.fg,
                        }}
                      >
                        {dateStr} · {timeStr}
                      </Text>
                    </View>
                    <View style={styles.cardRow}>
                      <Text style={{ fontSize: 13, color: theme.colors.muted }}>
                        {t('requests.duration')}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '500',
                          color: theme.colors.fg,
                        }}
                      >
                        {formatDurationMinutes(duration)}
                      </Text>
                    </View>
                  </View>

                  {activeTab === 'incoming' && b.previousTimestamp ? (
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.colors.warning, marginTop: 10 }}>
                      {t('requests.moved', {
                        when: `${formatDayMonth(new Date(b.previousTimestamp))} · ${formatTimeOfDay(new Date(b.previousTimestamp))}`,
                      })}
                    </Text>
                  ) : null}

                  {/* Actions */}
                  {tab === 'incoming' && (
                    <View style={styles.actions}>
                      <CallClientButton phone={b.clientPhone} />
                      <BarberBookingActions
                        bookingId={b.bookingId}
                        status={b.status}
                        timestamp={b.timestamp}
                        agreedTimestamp={b.agreedTimestamp}
                        onDone={() => {}}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
    );
  };

  return (
    <ScreenLayout>
      {/* Fixed header — stays put while the content below scrolls */}
      <View style={styles.header}>
        <Text
          style={{
            fontSize: 28,
            fontWeight: '700',
            color: theme.colors.fg,
            letterSpacing: -0.6,
          }}
        >
          {t('requests.title')}
        </Text>
        {incomingCount > 0 && (
          <View style={styles.countBadge}>
            <View
              style={[
                styles.dot,
                { backgroundColor: theme.colors.accent },
              ]}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: '500',
                color: theme.colors.accent,
              }}
            >
              {t('requests.newCount', { count: incomingCount })}
            </Text>
          </View>
        )}
      </View>
      <Text
        style={{
          paddingHorizontal: 20,
          fontSize: 14,
          color: theme.colors.muted,
          marginTop: 2,
        }}
      >
        {t('requests.subtitle')}
      </Text>

      {/* Fixed tabs */}
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: isActive
                    ? theme.colors.fg
                    : theme.colors.surface,
                  borderColor: isActive
                    ? 'transparent'
                    : theme.colors.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '500',
                  color: isActive ? theme.colors.bg : theme.colors.muted,
                }}
              >
                {tab.label}
              </Text>
              {tab.key === 'incoming' && incomingCount > 0 && (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: theme.colors.accent,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: theme.colors.onAccent,
                    }}
                  >
                    {incomingCount}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <Pager
        index={TAB_ORDER.indexOf(activeTab)}
        onIndexChange={(i) => setActiveTab(TAB_ORDER[i]!)}
        min={0}
        max={TAB_ORDER.length - 1}
        preload
        renderPage={(i) => renderTab(TAB_ORDER[i]!)}
      />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
  },
  tabBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  actions: {
    gap: 10,
    marginTop: 12,
  },
});
