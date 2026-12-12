// The client's date strip: a day the barber does not work cannot be picked.

import React from 'react';
import { fireEvent } from '@testing-library/react-native';
import { renderWithProviders } from '../../../tests/render-utils';
import { DateStrip } from '../../organisms/DateStrip';
import { tz, tzDate } from '../../lib/tashkent';

const START = tzDate(2026, 11, 1); // Tuesday

describe('DateStrip', () => {
  it('lets every day be picked when none is a day off', () => {
    const onSelect = jest.fn();
    const { getAllByRole } = renderWithProviders(
      <DateStrip startDate={START} selected={START} onSelect={onSelect} />,
    );
    const chips = getAllByRole('button');
    expect(chips).toHaveLength(7);
    fireEvent.press(chips[3]!);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('cannot pick the barber\'s day off', () => {
    const onSelect = jest.fn();
    const sunday = (d: Date) => tz.day(d) === 0;
    const { getAllByRole } = renderWithProviders(
      <DateStrip startDate={START} selected={START} onSelect={onSelect} isDisabled={sunday} />,
    );
    const chips = getAllByRole('button');
    // 1 Dec is a Tuesday, so the sixth chip (6 Dec) is the Sunday.
    expect(chips[5]!.props.accessibilityState).toMatchObject({ disabled: true });
    expect(chips[4]!.props.accessibilityState).toMatchObject({ disabled: false });
    fireEvent.press(chips[5]!);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('says why a day cannot be picked', () => {
    const sunday = (d: Date) => tz.day(d) === 0;
    const { getAllByText } = renderWithProviders(
      <DateStrip
        startDate={START}
        selected={START}
        onSelect={jest.fn()}
        isDisabled={sunday}
        disabledCaption="Day off"
      />,
    );
    expect(getAllByText('Day off')).toHaveLength(1);
  });
});
