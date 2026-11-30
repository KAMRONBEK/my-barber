// Barber workspace tab layout.
// Four tabs: Calendar, Requests, Earnings, Profile.

import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BarberTabBar } from '../../../src/navigation/BarberTabBar';
import { useCompletionReminders } from '../../../src/hooks/useCompletionReminders';

export default function BarberTabsLayout() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  useCompletionReminders();

  // A request may arrive while the app is in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void queryClient.invalidateQueries({ queryKey: ['barber-bookings'] });
      }
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <Tabs
      tabBar={(props) => <BarberTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen
        name="calendar"
        options={{
          title: t('tabs.calendar'),
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: t('tabs.requests') ?? 'Requests',
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: t('tabs.earnings') ?? 'Earnings',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
        }}
      />
    </Tabs>
  );
}
