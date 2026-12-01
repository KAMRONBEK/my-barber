// What to put in an empty place: a client who came without the app, or time the
// barber keeps for themselves.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { useTranslation } from 'react-i18next';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { Text } from '../../atoms/Text';
import { Icon, type IconName } from '../../atoms/Icon';
import { formatDayMonth, formatTimeOfDay, formatWeekdayShort } from '../../lib/format';
import type { AppTheme } from '../../lib/restyle';
import { useSheetStyle } from './sheet';

export interface CreateSheetProps {
  sheetRef: React.RefObject<React.ElementRef<typeof BottomSheetModal> | null>;
  /** The place that was chosen. */
  start: Date | null;
  onWalkIn: () => void;
  onBlock: () => void;
}

export const CreateSheet: React.FC<CreateSheetProps> = ({ sheetRef, start, onWalkIn, onBlock }) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();
  const sheet = useSheetStyle();

  const option = (icon: IconName, title: string, hint: string, onPress: () => void, testID: string) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.option, { backgroundColor: theme.colors.surface2, borderColor: theme.colors.border }]}
      testID={testID}
    >
      <View style={[styles.icon, { backgroundColor: theme.colors.surface }]}>
        <Icon name={icon} size={20} color={theme.colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: theme.colors.fg }}>{title}</Text>
        <Text style={{ fontSize: 12, color: theme.colors.muted, marginTop: 2 }}>{hint}</Text>
      </View>
      <Icon name="chevron-right" size={18} color={theme.colors.muted} />
    </Pressable>
  );

  return (
    <BottomSheetModal ref={sheetRef} enableDynamicSizing enablePanDownToClose {...sheet}>
      <BottomSheetView style={{ padding: 20, gap: 12 }}>
        <View style={{ alignItems: 'center', marginBottom: 4 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.fg }}>{t('calendar.chooseTitle')}</Text>
          {start ? (
            <Text style={{ fontSize: 13, color: theme.colors.muted, marginTop: 4 }}>
              {`${formatWeekdayShort(start)}, ${formatDayMonth(start)} · ${formatTimeOfDay(start)}`}
            </Text>
          ) : null}
        </View>
        {option('user', t('calendar.walkIn'), t('calendar.walkInHint'), onWalkIn, 'create-walk-in')}
        {option('clock', t('calendar.block'), t('calendar.blockHint'), onBlock, 'create-block')}
      </BottomSheetView>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
