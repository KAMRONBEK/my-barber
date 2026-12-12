// "By creating an account you accept the Terms and the Privacy Policy", with
// both documents one tap away.

import React from 'react';
import { Linking } from 'react-native';
import { useTheme } from '@shopify/restyle';
import { Trans } from 'react-i18next';
import { Text } from '../atoms/Text';
import { PRIVACY_URL, TERMS_URL } from '../lib/links';
import type { AppTheme } from '../lib/restyle';

export const ConsentNote: React.FC = () => {
  const theme = useTheme<AppTheme>();
  const link = { color: theme.colors.fg, fontWeight: '600' as const, textDecorationLine: 'underline' as const };

  return (
    <Text
      style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' }}
      testID="consent-note"
    >
      {/* One sentence per language, so the words around the links agree with them. */}
      <Trans
        i18nKey="help.consent"
        components={{
          terms: (
            <Text style={link} onPress={() => void Linking.openURL(TERMS_URL)} accessibilityRole="link" />
          ),
          privacy: (
            <Text style={link} onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" />
          ),
        }}
      />
    </Text>
  );
};
