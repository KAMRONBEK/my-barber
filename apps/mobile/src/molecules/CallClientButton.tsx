// "Call the client", for the barber's booking cards. Hidden while the API has
// no number for the booking.

import React from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';

export const CallClientButton: React.FC<{ phone?: string | null }> = ({ phone }) => {
  const { t } = useTranslation();
  if (!phone) return null;
  return (
    <Button
      fullWidth
      variant="secondary"
      label={t('barberActions.call')}
      onPress={() => void Linking.openURL(`tel:${phone}`)}
      testID="booking-call-client"
    />
  );
};
