// The frame every sign-up screen shares: navigation, progress, a heading, the
// fields, and the continue button pinned above the keyboard.

import React, { type PropsWithChildren, type ReactNode, type RefObject } from 'react';
import { StyleSheet, type ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@shopify/restyle';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BackButton } from '../atoms/BackButton';
import { Button } from '../atoms/Button';
import { Text } from '../atoms/Text';
import { AuthTopBar } from '../molecules/AuthTopBar';
import { SignupProgress } from '../molecules/SignupProgress';
import { FormScreen } from './FormScreen';
import type { AppTheme } from '../lib/restyle';

interface Props {
  step: number;
  total: number;
  title: string;
  body: string;
  /** Beside the back button, e.g. "I have an account" */
  action?: ReactNode;
  showBack?: boolean;
  failure?: string | null;
  buttonLabel?: string;
  onContinue: () => void;
  disabled?: boolean;
  loading?: boolean;
  testID: string;
  /** Small print under the button, e.g. the consent to the terms. */
  note?: React.ReactNode;
  scrollRef?: RefObject<ScrollView | null>;
}

export const SignupStep: React.FC<PropsWithChildren<Props>> = ({
  step,
  total,
  title,
  body,
  action,
  showBack = true,
  failure,
  buttonLabel,
  onContinue,
  disabled,
  loading,
  testID,
  note,
  scrollRef,
  children,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();

  return (
    <FormScreen
      scrollRef={scrollRef}
      header={
        <>
          <AuthTopBar>
            {showBack ? <BackButton /> : null}
            {action}
          </AuthTopBar>
          <SignupProgress step={step} total={total} />
        </>
      }
      footer={
        <>
          {failure ? (
            <Text
              style={{ color: theme.colors.danger, fontSize: 13, textAlign: 'center' }}
              accessibilityRole="alert"
            >
              {failure}
            </Text>
          ) : null}
          <Button
            fullWidth
            label={buttonLabel ?? t('common.continue')}
            onPress={onContinue}
            disabled={disabled}
            loading={loading}
            testID={testID}
          />
          {note}
        </>
      }
    >
      <Animated.View entering={FadeInDown.duration(320)} style={styles.heading}>
        <Text style={[styles.title, { color: theme.colors.fg }]}>{title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>{body}</Text>
      </Animated.View>
      {/* Fields stay direct children: their measured offsets are used to scroll. */}
      {children}
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  heading: { marginBottom: 20 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.6 },
  body: { marginTop: 6, fontSize: 14, lineHeight: 20 },
});
