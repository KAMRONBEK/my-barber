import React from 'react';
import { ScrollView } from 'react-native';
import { render } from '@testing-library/react-native';
import { useTabScrollTop } from '../hooks/useTabScrollTop';

const mockScrollToTop = jest.fn();
jest.mock('@react-navigation/native', () => ({ useScrollToTop: (ref: unknown) => mockScrollToTop(ref) }));

function Screen() {
  const ref = useTabScrollTop();
  return <ScrollView ref={ref} testID="list" />;
}

it('hands the tab\'s list to the navigator so a second press scrolls it to the top', () => {
  render(<Screen />);
  expect(mockScrollToTop).toHaveBeenCalledTimes(1);
  expect(mockScrollToTop.mock.calls[0]![0]).toHaveProperty('current');
});
