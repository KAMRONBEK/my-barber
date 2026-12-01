// Shared look of the calendar's bottom sheets.

import React, { useCallback } from 'react';
import { BottomSheetBackdrop, type BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useTheme } from '@shopify/restyle';
import type { AppTheme } from '../../lib/restyle';

export function useSheetStyle() {
  const theme = useTheme<AppTheme>();
  const backdropComponent = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" opacity={0.5} />
    ),
    [],
  );
  return {
    backdropComponent,
    backgroundStyle: { backgroundColor: theme.colors.surface },
    handleIndicatorStyle: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.colors.border },
  };
}
