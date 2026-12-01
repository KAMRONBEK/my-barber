import React from 'react';
import { Keyboard, Text, TextInput } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderWithProviders } from '../../tests/render-utils';
import { Input } from '../atoms/Input';
import { TapToDismiss } from '../atoms/TapToDismiss';
import { KEYBOARD_DONE_ID, KeyboardDoneBar } from '../molecules/KeyboardDoneBar';

describe('closing the keyboard', () => {
  it('gives a one-line field a Done key', () => {
    const { UNSAFE_getByType } = renderWithProviders(<Input value="" onChangeText={() => {}} />);
    expect(UNSAFE_getByType(TextInput).props.returnKeyType).toBe('done');
  });

  it('puts the Done bar over number pads and multi-line fields, not over plain text', () => {
    const pad = renderWithProviders(<Input value="" onChangeText={() => {}} keyboardType="number-pad" />);
    expect(pad.UNSAFE_getByType(TextInput).props.inputAccessoryViewID).toBe(KEYBOARD_DONE_ID);
    const note = renderWithProviders(<Input value="" onChangeText={() => {}} multiline />);
    expect(note.UNSAFE_getByType(TextInput).props.inputAccessoryViewID).toBe(KEYBOARD_DONE_ID);
    expect(note.UNSAFE_getByType(TextInput).props.returnKeyType).toBeUndefined();
    const text = renderWithProviders(<Input value="" onChangeText={() => {}} />);
    expect(text.UNSAFE_getByType(TextInput).props.inputAccessoryViewID).toBeUndefined();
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

  it('renders the Done bar without crashing', () => {
    expect(() => renderWithProviders(<KeyboardDoneBar />)).not.toThrow();
  });
});
