import React from 'react';
import { Keyboard, Text, TextInput } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import { Input } from '../atoms/Input';
import { TapToDismiss } from '../atoms/TapToDismiss';

const focus = (input: ReturnType<typeof renderWithProviders>['UNSAFE_getByType']) =>
  act(() => {
    input(TextInput).props.onFocus?.({});
  });

describe('closing the keyboard', () => {
  afterEach(() => jest.restoreAllMocks());

  it('gives a one-line field a Done key', () => {
    const { UNSAFE_getByType } = renderWithProviders(<Input value="" onChangeText={() => {}} />);
    expect(UNSAFE_getByType(TextInput).props.returnKeyType).toBe('done');
  });

  it('offers a Done button inside a number field while it has focus, and only then', () => {
    const { UNSAFE_getByType, queryByTestId } = renderWithProviders(
      <Input value="" onChangeText={() => {}} keyboardType="number-pad" />,
    );
    expect(queryByTestId('input-done')).toBeNull();
    focus(UNSAFE_getByType);
    expect(queryByTestId('input-done')).not.toBeNull();
    act(() => {
      UNSAFE_getByType(TextInput).props.onBlur?.({});
    });
    expect(queryByTestId('input-done')).toBeNull();
  });

  it('offers it in a multi-line field too, but not in plain text', () => {
    const note = renderWithProviders(<Input value="" onChangeText={() => {}} multiline />);
    focus(note.UNSAFE_getByType);
    expect(note.queryByTestId('input-done')).not.toBeNull();
    expect(note.UNSAFE_getByType(TextInput).props.returnKeyType).toBeUndefined();

    const text = renderWithProviders(<Input value="" onChangeText={() => {}} />);
    focus(text.UNSAFE_getByType);
    expect(text.queryByTestId('input-done')).toBeNull();
  });

  it('closes the keyboard when Done is pressed', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    const { UNSAFE_getByType, getByTestId } = renderWithProviders(
      <Input value="" onChangeText={() => {}} keyboardType="number-pad" />,
    );
    focus(UNSAFE_getByType);
    fireEvent.press(getByTestId('input-done'));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });


  it('closes the keyboard on a tap in an empty spot', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    const { getByTestId } = renderWithProviders(
      <TapToDismiss>
        <Text>empty</Text>
      </TapToDismiss>,
    );
    fireEvent.press(getByTestId('tap-to-dismiss'));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
