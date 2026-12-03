import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { popup } from '../lib/popup';

type Callback = (options: { data: { action: { type: string } } }) => void;

const mockNavigation = { dispatch: jest.fn() };
const mockPrevent = { on: false, callback: null as Callback | null };

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  usePreventRemove: (on: boolean, callback: Callback) => {
    mockPrevent.on = on;
    mockPrevent.callback = callback;
  },
}));

let allowLeave: () => void = () => {};

function Screen({ dirty }: { dirty: boolean }) {
  allowLeave = useDiscardGuard(dirty);
  return <Text>form</Text>;
}

/** What React Navigation does when the screen is about to be removed. */
function leave() {
  const action = { type: 'GO_BACK' };
  if (mockPrevent.on) mockPrevent.callback?.({ data: { action } });
  return action;
}

describe('leaving a form with unsaved edits', () => {
  let confirm: jest.SpyInstance;

  beforeEach(() => {
    mockNavigation.dispatch.mockClear();
    confirm = jest.spyOn(popup, 'confirm').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('holds the screen, so the native stack can hold the swipe, only while edited', () => {
    const { rerender } = render(<Screen dirty={false} />);
    expect(mockPrevent.on).toBe(false);
    rerender(<Screen dirty />);
    expect(mockPrevent.on).toBe(true);
  });

  it('asks first when something was edited', () => {
    render(<Screen dirty />);
    leave();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
  });

  it('does not ask when nothing was edited', () => {
    render(<Screen dirty={false} />);
    leave();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('lets the screen go without asking after a save', () => {
    render(<Screen dirty />);
    allowLeave();
    const action = leave();
    expect(confirm).not.toHaveBeenCalled();
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(action);
  });

  it('goes on with the held action only when the user chooses to leave', () => {
    render(<Screen dirty />);
    const action = leave();
    const buttons = confirm.mock.calls[0][2] as {
      style?: string;
      onPress?: () => void;
    }[];
    buttons.find((b) => b.style === 'cancel')?.onPress?.();
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    buttons.find((b) => b.style === 'destructive')?.onPress?.();
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(action);
  });
});
