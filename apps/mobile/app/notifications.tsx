// Notifications screen (shared by both roles). Fetches from GET
// /notifications, which resolves the recipient from the JWT. Grouped
// notification rows with icon badges, relative timestamps, tap-to-deep-link,
// and barber-only Accept/Reject inline actions for booking-request types.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import { popup } from '../src/lib/popup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { loadErrorKey } from '../src/lib/loadError';
import { useRouter } from 'expo-router';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { Text } from '../src/atoms/Text';
import { Button } from '../src/atoms/Button';
import { Icon, type IconName } from '../src/atoms/Icon';
import { ScreenHeader } from '../src/molecules/ScreenHeader';
import { ScreenLayout } from '../src/templates/ScreenLayout';
import { api, getBarberBookings, patchBookingStatus } from '../src/lib/api';
import { barberActions, invalidateBarberBookings } from '../src/lib/bookingActions';
import { bookingErrorKey } from '../src/lib/bookingErrors';
import { timeAgo } from '../src/lib/format';
import { useAuthStore } from '../src/lib/auth';
import {
  invalidateQueriesForNotification,
  resolveNotificationRoute,
} from '../src/lib/notificationRouting';
import type { AppTheme } from '../src/lib/restyle';

type NotificationType =
  | 'booking_confirmed'
  | 'booking_declined'
  | 'booking_rescheduled'
  | 'booking_cancelled'
  | 'booking_completed'
  | 'no_show'
  | 'booking_request'
  | 'booking_client_no_show_signal'
  | 'system';

interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  /** From inbox `metadata.booking_id` — absent for non-booking (system) rows. */
  bookingId: string | null;
}

// Raw shape from GET /notifications — snake_case fields, and the array
// lives under `data.items`, not `data` directly (that's a cursor page:
// { items, next_cursor, unread_count }).
interface NotificationApiItem {
  id: string;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
}

const KNOWN_TYPES: NotificationType[] = [
  'booking_confirmed',
  'booking_declined',
  'booking_rescheduled',
  'booking_cancelled',
  'booking_completed',
  'no_show',
  'booking_request',
  'booking_client_no_show_signal',
  'system',
];

async function fetchNotifications(): Promise<NotificationItem[]> {
  // `/notifications` resolves the recipient (barber vs. client) from the JWT
  // — unlike the `/client/notifications` alias, it also works for barbers.
  const r = await api.get<{
    ok: boolean;
    data: { items: NotificationApiItem[] };
  }>('/notifications');
  const items = r.data.data?.items ?? [];
  return items.map((item) => ({
    id: item.id,
    type: (KNOWN_TYPES as string[]).includes(item.type)
      ? (item.type as NotificationType)
      : 'system',
    title: item.title,
    body: item.body,
    isRead: item.read_at !== null,
    createdAt: item.created_at,
    bookingId:
      typeof item.metadata?.booking_id === 'string'
        ? item.metadata.booking_id
        : null,
  }));
}

// Icons stay neutral; only news that something fell through is shown in red.
const TYPE_CONFIG: Record<
  NotificationItem['type'],
  { icon: IconName; danger?: boolean }
> = {
  booking_confirmed: { icon: 'check' },
  booking_declined: { icon: 'x', danger: true },
  booking_rescheduled: { icon: 'calendar' },
  booking_cancelled: { icon: 'x', danger: true },
  booking_completed: { icon: 'check' },
  no_show: { icon: 'bell', danger: true },
  booking_request: { icon: 'calendar' },
  booking_client_no_show_signal: { icon: 'bell' },
  system: { icon: 'mail' },
};

export default function NotificationsScreen() {
  const theme = useTheme<AppTheme>();
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.role);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    staleTime: 15_000,
  });

  const notifications = data ?? [];

  // A request notification offers its buttons only while the booking still
  // waits for an answer; the notification itself never changes.
  const bookingsQuery = useQuery({
    queryKey: ['barber-bookings'],
    queryFn: () => getBarberBookings(),
    staleTime: 15_000,
    enabled: role === 'barber',
  });
  const awaitingAnswer = new Set(
    (bookingsQuery.data ?? [])
      .filter((b) => barberActions(b.status, b.timestamp).includes('confirm'))
      .map((b) => b.bookingId),
  );
  const [answering, setAnswering] = useState<string | null>(null);

  async function markAllRead() {
    try {
      await api.post('/notifications/read-all');
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Fail silently — best-effort
    }
  }

  async function markRead(id: string) {
    try {
      await api.patch(`/notifications/${id}/read`);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Fail silently — best-effort
    }
  }

  function handlePress(notif: NotificationItem) {
    if (!notif.isRead) void markRead(notif.id);
    invalidateQueriesForNotification(queryClient, role, notif.type);
    router.push(resolveNotificationRoute(role, notif.type) as any);
  }

  // Only barbers receive `booking_request` (a fresh booking awaiting their
  // decision — see bookingLifecycleNotifications.ts) so this is a barber-only
  // action, and it hits the barber status endpoint by the booking's own id,
  // not the notification's id.
  async function handleBookingAction(
    notif: NotificationItem,
    status: 'confirmed' | 'declined',
  ) {
    if (!notif.bookingId || answering) return;
    setAnswering(notif.bookingId);
    try {
      await patchBookingStatus(notif.bookingId, status);
      void markRead(notif.id);
    } catch (error) {
      popup.error(t(bookingErrorKey(error)));
    } finally {
      invalidateBarberBookings(queryClient);
      await bookingsQuery.refetch();
      setAnswering(null);
    }
  }

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('notifications.title')}
        right={
          <Pressable
            onPress={markAllRead}
            style={[styles.markAllBtn, { backgroundColor: theme.colors.surface2 }]}
            accessibilityRole="button"
            accessibilityLabel={t('notifications.markAllRead')}
          >
            <Icon name="check-double" size={17} color={theme.colors.accent} />
          </Pressable>
        }
      />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <Text style={{ color: theme.colors.danger, marginBottom: 12 }}>
            {t(loadErrorKey(error))}
          </Text>
          <Button label={t('common.retry')} onPress={() => refetch()} />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.center}>
          <View
            style={[
              styles.emptyIcon,
              { backgroundColor: theme.colors.surface2 },
            ]}
          >
            <Icon name="bell" size={32} color={theme.colors.muted2} />
          </View>
          <Text
            style={{
              marginTop: 16,
              fontSize: 17,
              fontWeight: '600',
              color: theme.colors.fg,
              textAlign: 'center',
            }}
          >
            {t('notifications.emptyTitle')}
          </Text>
          <Text
            style={{
              marginTop: 6,
              fontSize: 14,
              color: theme.colors.muted,
              textAlign: 'center',
              paddingHorizontal: 40,
            }}
          >
            {t('notifications.emptyBody')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(notif) => notif.id}
          // The rows read `answering` and the awaiting set, which are not part of `data`.
          extraData={`${answering ?? ''}|${[...awaitingAnswer].join(',')}`}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          windowSize={7}
          removeClippedSubviews
          renderItem={({ item: notif }) => {
            const cfg = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.system;
            return (
              <Pressable
                key={notif.id}
                onPress={() => handlePress(notif)}
                style={[
                  styles.row,
                  {
                    backgroundColor: notif.isRead
                      ? theme.colors.surface
                      : theme.colors.surface2,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                {/* Unread dot */}
                {!notif.isRead ? (
                  <View
                    style={[
                      styles.unreadDot,
                      { backgroundColor: theme.colors.info },
                    ]}
                  />
                ) : (
                  <View style={styles.unreadDotPlaceholder} />
                )}

                <View
                  style={[
                    styles.iconBadge,
                    {
                      backgroundColor: cfg.danger ? theme.colors.dangerSoft : theme.colors.bg,
                    },
                  ]}
                >
                  <Icon
                    name={cfg.icon}
                    size={18}
                    color={cfg.danger ? theme.colors.danger : theme.colors.fg2}
                  />
                </View>

                {/* Content */}
                <View style={styles.content}>
                  <View style={styles.contentHead}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: notif.isRead ? '500' : '700',
                        color: theme.colors.fg,
                        flex: 1,
                      }}
                      numberOfLines={1}
                    >
                      {notif.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        color: theme.colors.muted2,
                        marginLeft: 8,
                      }}
                    >
                      {timeAgo(notif.createdAt)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 13,
                      color: theme.colors.muted,
                      marginTop: 2,
                      lineHeight: 18,
                    }}
                    numberOfLines={2}
                  >
                    {notif.body}
                  </Text>

                  {/* Inline Accept/Reject — barber-only, matches the
                      barber-only booking_request notification type. */}
                  {notif.type === 'booking_request' &&
                  notif.bookingId &&
                  awaitingAnswer.has(notif.bookingId) ? (
                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => handleBookingAction(notif, 'confirmed')}
                        disabled={answering !== null}
                        style={[
                          styles.actionBtn,
                          { backgroundColor: theme.colors.successSoft },
                        ]}
                      >
                        <Text
                          style={{
                            color: theme.colors.success,
                            fontSize: 12,
                            fontWeight: '600',
                          }}
                        >
                          {t('notifications.accept')}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleBookingAction(notif, 'declined')}
                        disabled={answering !== null}
                        style={[
                          styles.actionBtn,
                          { backgroundColor: theme.colors.dangerSoft },
                        ]}
                      >
                        <Text
                          style={{
                            color: theme.colors.danger,
                            fontSize: 12,
                            fontWeight: '600',
                          }}
                        >
                          {t('notifications.reject')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  markAllBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
    flexShrink: 0,
  },
  unreadDotPlaceholder: {
    width: 8,
    flexShrink: 0,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  contentHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
});
