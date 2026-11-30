// Placeholder cards shaped like the bookings list while it loads.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { Skeleton } from '../atoms/Skeleton';
import type { AppTheme } from '../lib/restyle';

export const BookingListSkeleton: React.FC = () => {
  const theme = useTheme<AppTheme>();

  return (
    <View testID="bookings-loading">
      <Skeleton style={styles.heading} />
      <View style={styles.list}>
        {[0, 1, 2].map((row) => (
          <View
            key={row}
            style={[
              styles.card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <Skeleton style={styles.date} />
            <View style={styles.lines}>
              <Skeleton style={styles.title} />
              <Skeleton style={styles.line} />
              <Skeleton style={styles.line} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  heading: { width: 120, height: 14, marginBottom: 12 },
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  date: { width: 52, height: 60, borderRadius: 12 },
  lines: { flex: 1, gap: 10, paddingVertical: 4 },
  title: { width: '55%', height: 14 },
  line: { width: '40%', height: 10 },
});
