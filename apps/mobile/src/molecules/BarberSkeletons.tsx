// Placeholders shaped like the barber cards, so a list keeps its layout while
// it loads.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { Skeleton } from '../atoms/Skeleton';
import type { AppTheme } from '../lib/restyle';

interface Props {
  count: number;
  /** `card` matches BarberCard (home), `row` matches BarberListRow (search). */
  variant: 'card' | 'row';
}

export const BarberSkeletons: React.FC<Props> = ({ count, variant }) => {
  const theme = useTheme<AppTheme>();
  return (
    <View style={styles.list} testID="barber-skeletons">
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.item,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <Skeleton style={variant === 'card' ? styles.cardThumb : styles.rowThumb} />
          <View style={styles.lines}>
            <Skeleton style={styles.name} />
            <Skeleton style={styles.line} />
            <Skeleton style={styles.price} />
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: { gap: 12 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardThumb: { width: 80, height: 80, borderRadius: 14 },
  rowThumb: { width: 84, height: 100, borderRadius: 14 },
  lines: { flex: 1, gap: 10 },
  name: { width: '60%', height: 15 },
  line: { width: '35%', height: 12 },
  price: { width: '45%', height: 12 },
});
