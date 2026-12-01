/* eslint-env jest */
import request from 'supertest';
import { createApp } from '../../appFactory';
import { COLLECTIONS, db } from '../../config/database';
import { seedDoc } from '../support/mockFirestore';
import { signBarberToken, signClientToken } from '../support/authHelpers';

const app = createApp();

const BARBER = 'off-barber';
const CLIENT = 'off-client';
/** Monday 10:00 in Tashkent, then Tuesday. */
const MON = '2099-03-02T05:00:00.000Z';
const TUE = '2099-03-03T05:00:00.000Z';
const weekdayOf = (iso: string) =>
  new Date(new Date(iso).getTime() + 5 * 3_600_000).getUTCDay();
const MONDAY = weekdayOf(MON);
const TUESDAY = weekdayOf(TUE);

const asBarber = () => `Bearer ${signBarberToken(BARBER, 'b')}`;
const asClient = () => `Bearer ${signClientToken(CLIENT, 'c')}`;

function seedBooking(id: string, timestamp: string, extra = {}) {
  seedDoc(COLLECTIONS.BOOKINGS, id, {
    barberId: BARBER,
    clientId: CLIENT,
    timestamp,
    status: 'confirmed',
    updatedAt: new Date(),
    ...extra,
  });
  seedDoc(COLLECTIONS.BOOKING_SERVICES, `link-${id}`, {
    bookingId: id,
    serviceId: 'svc',
  });
}

const setDaysOff = (daysOff: unknown) =>
  request(app)
    .put('/barber/update')
    .set('Authorization', asBarber())
    .send({ daysOff });

const storedDaysOff = async () =>
  (
    await db.getFirestore().collection(COLLECTIONS.BARBERS).doc(BARBER).get()
  ).data()?.daysOff;

beforeEach(() => {
  seedDoc(COLLECTIONS.BARBERS, BARBER, {
    username: 'login_off',
    password: 'hash',
    firstName: 'Bob',
    lastName: 'Barber',
    phone: '+998901000000',
    location: 'Tashkent',
    birthDate: '1990-01-01',
    workingHours: '09:00 - 18:00',
    images: [],
    approvalStatus: 'approved',
  });
  seedDoc(COLLECTIONS.CLIENTS, CLIENT, {
    username: 'login_off_client',
    firstName: 'Carl',
    lastName: 'Client',
    phone: '+998902000000',
  });
  seedDoc(COLLECTIONS.BARBER_SERVICES, 'svc', {
    barberId: BARBER,
    name: 'Cut',
    price: 1000,
    durationMinutes: 30,
  });
});

describe('setting days off', () => {
  it('saves the weekdays when nothing stands in the way', async () => {
    await setDaysOff([0, 6]).expect(200);
    expect(await storedDaysOff()).toEqual([0, 6]);
    await setDaysOff([]).expect(200);
    expect(await storedDaysOff()).toEqual([]);
  });

  it('refuses a day that has an agreed visit or a request, and says which', async () => {
    seedBooking('agreed', MON);
    seedBooking('asked', '2099-03-09T05:00:00.000Z', {
      status: 'pending_confirmation',
    });
    const res = await setDaysOff([MONDAY]).expect(409);
    expect(res.body.code).toBe('DAYS_OFF_HAVE_BOOKINGS');
    expect(
      res.body.conflicts.map((c: { bookingId: string }) => c.bookingId)
    ).toEqual(['agreed', 'asked']);
    expect(await storedDaysOff()).toBeUndefined();
  });

  it("is not stopped by cancelled visits, the barber's own blocks or other weekdays", async () => {
    seedBooking('gone', MON, { status: 'cancelled' });
    seedBooking('declined', MON, { status: 'declined' });
    seedDoc(COLLECTIONS.BOOKINGS, 'lunch', {
      barberId: BARBER,
      clientId: '',
      kind: 'time_block',
      durationMinutes: 60,
      timestamp: MON,
      status: 'confirmed',
    });
    seedBooking('tue', TUE);
    await setDaysOff([MONDAY]).expect(200);
    await setDaysOff([TUESDAY]).expect(409);
  });

  it('checks only the days that are new', async () => {
    await setDaysOff([MONDAY]).expect(200);
    // A visit that was already on that day does not block saving it again.
    seedBooking('old', MON);
    await setDaysOff([MONDAY]).expect(200);
  });

  it('rejects anything that is not a list of different weekdays', async () => {
    await setDaysOff([7]).expect(400);
    await setDaysOff([1, 1]).expect(400);
    await setDaysOff([0, 1, 2, 3, 4, 5, 6]).expect(400);
    await setDaysOff('sunday').expect(400);
  });
});

describe('booking on a day off', () => {
  beforeEach(async () => {
    await setDaysOff([MONDAY]).expect(200);
  });

  it('is refused for a client and open on the other days', async () => {
    const book = (timestamp: string) =>
      request(app)
        .post('/client/bookings')
        .set('Authorization', asClient())
        .send({ barberId: BARBER, serviceIds: ['svc'], timestamp });
    const off = await book(MON).expect(400);
    expect(off.body.code).toBe('DAY_OFF');
    await book(TUE).expect(201);
  });

  it('is refused when a client moves a visit onto it, allowed for the barber', async () => {
    seedBooking('mine', TUE);
    await request(app)
      .post('/client/bookings/mine/reschedule')
      .set('Authorization', asClient())
      .send({ timestamp: MON })
      .expect(400);
    await request(app)
      .post('/barber/bookings/mine/reschedule')
      .set('Authorization', asBarber())
      .send({ timestamp: MON })
      .expect(200);
  });

  it('is still possible for the barber to write someone down or block time', async () => {
    await request(app)
      .post('/barber/bookings/walk-in')
      .set('Authorization', asBarber())
      .send({ timestamp: MON, serviceIds: ['svc'], guestName: 'Ali' })
      .expect(201);
    await request(app)
      .post('/barber/time-blocks')
      .set('Authorization', asBarber())
      .send({ timestamp: '2099-03-02T08:00:00.000Z', durationMinutes: 60 })
      .expect(201);
  });
});
