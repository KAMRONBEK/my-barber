// One sign-up field bound to the draft; see useSignupFields.

import React from 'react';
import { View, type LayoutChangeEvent, type TextInput, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Input, type InputProps } from '../atoms/Input';
import { PhoneInput } from './PhoneInput';

interface Props extends Omit<InputProps, 'value' | 'onChangeText' | 'errorText' | 'onLayout'> {
  value: string;
  errorKey?: string;
  inputRef: (node: TextInput | null) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  onChangeText: (text: string) => void;
  /** Uses the +998 phone field */
  phone?: boolean;
  containerStyle?: ViewStyle;
}

export const SignupField: React.FC<Props> = ({
  errorKey,
  inputRef,
  onLayout,
  phone,
  containerStyle,
  ...props
}) => {
  const { t } = useTranslation();
  const errorText = errorKey ? t(errorKey) : undefined;
  return (
    <View onLayout={onLayout} style={containerStyle}>
      {phone ? (
        <PhoneInput {...props} ref={inputRef} errorText={errorText} />
      ) : (
        <Input autoCorrect={false} {...props} ref={inputRef} errorText={errorText} />
      )}
    </View>
  );
};
