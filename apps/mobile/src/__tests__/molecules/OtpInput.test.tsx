// The code field: six cells that show what is typed.

import React from 'react';
import { fireEvent } from '@testing-library/react-native';
import { renderWithProviders } from '../../../tests/render-utils';
import { OtpInput } from '../../molecules/OtpInput';

// Plain stand-ins: the transitions themselves are not under test.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { out: () => undefined, quad: undefined },
    FadeIn: { duration: () => undefined },
    interpolateColor: (_value: number, _input: number[], output: string[]) => output[0],
    useSharedValue: (initial: number) => ({ value: initial }),
    useAnimatedStyle: (fn: () => object) => fn(),
    withTiming: (to: number) => to,
  };
});

const ref = { current: null };

function setup(value: string, onChange = jest.fn(), seconds = 0) {
  return renderWithProviders(
    <OtpInput
      value={value}
      onChange={onChange}
      seconds={seconds}
      onResend={jest.fn()}
      inputRef={ref}
    />,
  );
}

describe('OtpInput', () => {
  it('draws six cells and puts each digit in its own', () => {
    const { getAllByTestId, getByText } = setup('123');
    expect(getAllByTestId('otp-cell')).toHaveLength(6);
    expect(getByText('1')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
  });

  it('passes typing on', () => {
    const onChange = jest.fn();
    const { getByTestId } = setup('', onChange);
    fireEvent.changeText(getByTestId('otp-input'), '000000');
    expect(onChange).toHaveBeenCalledWith('000000');
  });

  it('shows the wait before another code can be asked for', () => {
    const { queryByTestId } = setup('', jest.fn(), 12);
    expect(queryByTestId('otp-resend')).toBeNull();
  });

  it('offers to send again once the wait is over', () => {
    const { getByTestId } = setup('', jest.fn(), 0);
    expect(getByTestId('otp-resend')).toBeTruthy();
  });
});
