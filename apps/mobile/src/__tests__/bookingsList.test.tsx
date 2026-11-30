import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { renderWithProviders } from '../../tests/render-utils';
import { UpcomingBanner } from '../molecules/UpcomingBanner';
import {
  PAST_QUERY_KEY,
  UPCOMING_QUERY_KEY,
  listState,
  showCancelledBooking,
  showCreatedBooking,
  type ClientBooking,
} from '../lib/bookings';
import i18n from '../lib/i18n';

// The pulsing block needs the native animation runtime, absent in tests.
jest.mock('../atoms/Skeleton', () => ({ Skeleton: () => null }));

const booking = (id: string, day: number, status = 'confirmed'): ClientBooking => ({
  id,
  timestamp: `2099-03-0${day}T05:00:00.000Z`,
  status,
  barber_id: 'b1',
});

const clients: QueryClient[] = [];
function client(): QueryClient {
  const queryClient = new QueryClient();
  clients.push(queryClient);
  return queryClient;
}
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

const ids = (c: QueryClient, key: readonly string[]) =>
  c.getQueryData<ClientBooking[]>(key)?.map((b) => b.id);

describe('a booking that was just made', () => {
  it('is in the cached list straight away, newest first', async () => {
    const c = client();
    c.setQueryData(UPCOMING_QUERY_KEY, [booking('late', 5), booking('soon', 1)]);
    await showCreatedBooking(c, booking('new', 3, 'pending_confirmation'));
    expect(ids(c, UPCOMING_QUERY_KEY)).toEqual(['late', 'new', 'soon']);
    expect(c.getQueryState(UPCOMING_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it('replaces an empty list', async () => {
    const c = client();
    c.setQueryData(UPCOMING_QUERY_KEY, []);
    await showCreatedBooking(c, booking('new', 3));
    expect(ids(c, UPCOMING_QUERY_KEY)).toEqual(['new']);
  });

  it('does not invent a list that was never loaded', async () => {
    const c = client();
    await showCreatedBooking(c, booking('new', 3));
    expect(c.getQueryData(UPCOMING_QUERY_KEY)).toBeUndefined();
  });

  it('is not overwritten by a request that started earlier', async () => {
    const c = client();
    c.setQueryData(UPCOMING_QUERY_KEY, []);
    let answer: (items: ClientBooking[]) => void = () => {};
    const slow = c
      .fetchQuery({
        queryKey: UPCOMING_QUERY_KEY,
        queryFn: () => new Promise<ClientBooking[]>((resolve) => (answer = resolve)),
      })
      .catch(() => {});
    await showCreatedBooking(c, booking('new', 3));
    answer([]);
    await slow;
    expect(ids(c, UPCOMING_QUERY_KEY)).toEqual(['new']);
  });
});

describe('a booking that was just cancelled', () => {
  it('moves from upcoming to past', async () => {
    const c = client();
    c.setQueryData(UPCOMING_QUERY_KEY, [booking('a', 5), booking('b', 3)]);
    c.setQueryData(PAST_QUERY_KEY, [booking('old', 1, 'completed')]);
    await showCancelledBooking(c, 'b');
    expect(ids(c, UPCOMING_QUERY_KEY)).toEqual(['a']);
    expect(ids(c, PAST_QUERY_KEY)).toEqual(['b', 'old']);
    expect(c.getQueryData<ClientBooking[]>(PAST_QUERY_KEY)?.[0].status).toBe('cancelled');
  });

  it('leaves the past list to load if it never did', async () => {
    const c = client();
    c.setQueryData(UPCOMING_QUERY_KEY, [booking('b', 3)]);
    await showCancelledBooking(c, 'b');
    expect(ids(c, UPCOMING_QUERY_KEY)).toEqual([]);
    expect(c.getQueryData(PAST_QUERY_KEY)).toBeUndefined();
  });
});

describe('list state', () => {
  const state = (count: number, isPending: boolean, isError = false) =>
    listState({ count, isPending, isError });

  it('claims empty only when the data has arrived', () => {
    expect(state(0, true)).toBe('loading');
    expect(state(0, false)).toBe('empty');
    expect(state(0, false, true)).toBe('error');
  });

  it('keeps showing what it has', () => {
    expect(state(2, false, true)).toBe('list');
    expect(state(2, true)).toBe('list');
  });
});

describe('home card', () => {
  it('does not say there are no bookings while loading', () => {
    const text = i18n.t('home.noUpcoming');
    const loading = renderWithProviders(<UpcomingBanner isLoading />);
    expect(loading.queryByText(text)).toBeNull();
    expect(loading.getByTestId('upcoming-loading')).toBeTruthy();
    expect(renderWithProviders(<UpcomingBanner />).getByText(text)).toBeTruthy();
  });
});
