/* eslint-env jest */
import {
  buildBookingLifecyclePushData,
  getBookingLifecycleDeliveries,
} from '../../services/bookingLifecycleNotifications';

describe('bookingLifecycleNotifications', () => {
  const bookingSnapshot = () => ({
    id: 'o1',
    barberId: 'b1',
    clientId: 'c1',
    timestamp: '2026-06-01T12:00:00.000Z',
  });

  it('covers booking create (barber only)', () => {
    const deliveries = getBookingLifecycleDeliveries(
      'booking_created',
      bookingSnapshot()
    );
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].recipientType).toBe('barber');
    expect(deliveries[0].notificationType).toBe('booking_request');
  });

  it('tells only the client when the barber moves a visit', () => {
    const deliveries = getBookingLifecycleDeliveries(
      'booking_rescheduled',
      bookingSnapshot()
    );
    expect(deliveries.map(d => d.recipientType)).toEqual(['client']);
  });

  it('tells the client that a declined move keeps the old time', () => {
    const [delivery, ...rest] = getBookingLifecycleDeliveries(
      'booking_reschedule_declined',
      bookingSnapshot()
    );
    expect(rest).toHaveLength(0);
    expect(delivery.recipientType).toBe('client');
    expect(delivery.notificationType).toBe('booking_declined');
    expect(delivery.body).toContain('1-iyun, 17:00');
  });

  it('covers cancel variants', () => {
    const byClient = getBookingLifecycleDeliveries(
      'booking_cancelled',
      bookingSnapshot(),
      {
        cancelled_by: 'client',
      }
    );
    expect(byClient).toHaveLength(1);
    expect(byClient[0].recipientType).toBe('barber');

    const byBarber = getBookingLifecycleDeliveries(
      'booking_cancelled',
      bookingSnapshot(),
      {
        cancelled_by: 'barber',
      }
    );
    expect(byBarber).toHaveLength(1);
    expect(byBarber[0].recipientType).toBe('client');
  });

  it('covers cancel noop when cancelled_by unknown', () => {
    expect(
      getBookingLifecycleDeliveries('booking_cancelled', bookingSnapshot(), {
        cancelled_by: 'nobody',
      })
    ).toEqual([]);
    expect(
      getBookingLifecycleDeliveries('booking_cancelled', bookingSnapshot())
    ).toEqual([]);
  });

  it('includes cancelled_by string in push data when present', () => {
    const data = buildBookingLifecyclePushData(
      'booking_cancelled',
      'o-x',
      'booking_cancelled',
      { cancelled_by: 'client' }
    );
    expect(data.notification_type).toBe('booking_cancelled');
    expect(data.cancelled_by).toBe('client');
    expect(data.booking_id).toBe('o-x');
    expect(data.kind).toBe('booking_cancelled');
  });

  it('covers client no-show signal (barber only)', () => {
    const deliveries = getBookingLifecycleDeliveries(
      'booking_client_no_show_signal',
      bookingSnapshot()
    );
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].recipientType).toBe('barber');
  });

  it('tells the barber about a request to move a booking, with the new time', () => {
    const [ru] = getBookingLifecycleDeliveries(
      'booking_reschedule_requested',
      bookingSnapshot(),
      undefined,
      { barber: 'ru' }
    );
    expect(ru.recipientType).toBe('barber');
    // The barber answers it in the requests list, like a new request.
    expect(ru.notificationType).toBe('booking_request');
    expect(ru.title).toBe('Просьба о переносе');
    expect(ru.body).toMatch(/^Клиент просит перенести запись на .+\d/);

    const [uz] = getBookingLifecycleDeliveries(
      'booking_reschedule_requested',
      bookingSnapshot()
    );
    expect(uz.title).toBe("Ko'chirish so'rovi");
  });

  it('sends the client of a requested move nothing: they just asked', () => {
    const out = getBookingLifecycleDeliveries(
      'booking_reschedule_requested',
      bookingSnapshot()
    );
    expect(out.map(d => d.recipientType)).toEqual(['barber']);
  });
});
