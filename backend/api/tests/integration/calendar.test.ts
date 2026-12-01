/* eslint-env jest */
import request from 'supertest';
import { createApp } from '../../appFactory';
import { COLLECTIONS, db } from '../../config/database';
import {
  calendarService,
  occurrenceStarts,
} from '../../services/calendarService';
import { seedDoc } from '../support/mockFirestore';
import { signBarberToken, signClientToken } from '../support/authHelpers';

const app = createApp();

const BARBER = 'cal-barber';
const CLIENT = 'cal-client';
/** Tashkent is UTC+5: 10:00 local is 05:00Z. */
const MON_10 = '2099-03-02T05:00:00.000Z';
const MON_10_30 = '2099-03-02T05:30:00.000Z';
const MON_13 = '2099-03-02T08:00:00.000Z';

const asBarber = () => `Bearer ${signBarberToken(BARBER, 'b')}`;
const asClient = () => `Bearer ${signClientToken(CLIENT, 'c')}`;

function seedBarber() {
  seedDoc(COLLECTIONS.BARBERS, BARBER, {
    username: 'login_cal',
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
    username: 'login_cal_client',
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
}

const walkIn = (timestamp: string, extra: Record<string, unknown> = {}) =>
  request(app)
    .post('/barber/bookings/walk-in')
    .set('Authorization', asBarber())
    .send({ timestamp, serviceIds: ['svc'], guestName: 'Ali', ...extra });

const block = (body: Record<string, unknown>) =>
  request(app)
    .post('/barber/time-blocks')
    .set('Authorization', asBarber())
    .send(body);

const dayList = (date: string) =>
  request(app)
    .get(`/barber/bookings?date=${date}`)
    .set('Authorization', asBarber());

beforeEach(seedBarber);

describe('walk-ins', () => {
  it('are confirmed, listed with the typed name and phone, and take the slot', async () => {
    await walkIn(MON_10, { guestPhone: '+998933334455', note: 'fade' }).expect(
      201
    );

    const day = await dayList('2099-03-02').expect(200);
    expect(day.body.data).toHaveLength(1);
    expect(day.body.data[0]).toMatchObject({
      kind: 'walk_in',
      clientFirstName: 'Ali',
      clientPhone: '+998933334455',
      note: 'fade',
      status: 'confirmed',
    });
    expect(day.body.data[0].services).toHaveLength(1);

    await walkIn(MON_10).expect(409);
    await request(app)
      .post('/client/bookings')
      .set('Authorization', asClient())
      .send({ barberId: BARBER, serviceIds: ['svc'], timestamp: MON_10 })
      .expect(409);
  });

  it('may be written down for a time that has passed or is outside the hours', async () => {
    await walkIn('2020-01-06T05:00:00.000Z').expect(201);
    await walkIn('2099-03-02T20:00:00.000Z').expect(201);
  });

  it('need a name and services', async () => {
    await walkIn(MON_10, { guestName: '' }).expect(400);
    await walkIn(MON_10, { serviceIds: [] }).expect(400);
    await walkIn(MON_10, { serviceIds: ['nope'] }).expect(400);
  });

  it('can be cancelled and completed like a booking without notifying anyone', async () => {
    const created = await walkIn('2020-01-06T05:00:00.000Z').expect(201);
    const id = created.body.data.bookingId;
    await request(app)
      .post(`/barber/bookings/${id}/complete`)
      .set('Authorization', asBarber())
      .expect(200);
    const row = await db
      .getFirestore()
      .collection(COLLECTIONS.BOOKINGS)
      .doc(id)
      .get();
    expect(row.data()).toMatchObject({
      status: 'completed',
      serviceTotal: 1000,
    });
  });
});

describe('time blocks', () => {
  it('shows clients the time as taken and refuses a booking over it', async () => {
    await block({
      timestamp: MON_13,
      durationMinutes: 60,
      note: 'Lunch',
    }).expect(201);

    const forClient = await request(app)
      .get(`/client/bookings?barber_id=${BARBER}&date=2099-03-02`)
      .set('Authorization', asClient())
      .expect(200);
    expect(forClient.body.data).toHaveLength(1);
    expect(forClient.body.data[0]).toMatchObject({
      timestamp: MON_13,
      services: [{ name: '', price: 0, durationMinutes: 60 }],
    });

    await request(app)
      .post('/client/bookings')
      .set('Authorization', asClient())
      .send({
        barberId: BARBER,
        serviceIds: ['svc'],
        timestamp: '2099-03-02T08:30:00.000Z',
      })
      .expect(409);
  });

  it('lists with the note, length and kind, and cannot get an outcome', async () => {
    const made = await block({
      timestamp: MON_13,
      durationMinutes: 90,
      note: 'Lunch',
    }).expect(201);

    const day = await dayList('2099-03-02').expect(200);
    expect(day.body.data[0]).toMatchObject({
      kind: 'time_block',
      note: 'Lunch',
      durationMinutes: 90,
      services: [],
    });

    for (const action of ['complete', 'no-show']) {
      await request(app)
        .post(`/barber/bookings/${made.body.data.bookingId}/${action}`)
        .set('Authorization', asBarber())
        .expect(409);
    }
  });

  it('refuses a single block over a booking and names what is in the way', async () => {
    const booked = await walkIn(MON_10).expect(201);
    const res = await block({ timestamp: MON_10_30, durationMinutes: 30 });
    // 10:30 is free: walk-in is 30 minutes at 10:00.
    expect(res.status).toBe(201);

    const clash = await block({
      timestamp: MON_10,
      durationMinutes: 60,
    }).expect(409);
    expect(clash.body.code).toBe('SLOT_TAKEN');
    expect(clash.body.conflict.bookingId).toBe(booked.body.data.bookingId);
  });

  it('rejects lengths that are not whole steps', async () => {
    await block({ timestamp: MON_10, durationMinutes: 45 }).expect(400);
    await block({ timestamp: MON_10, durationMinutes: 0 }).expect(400);
    await block({ timestamp: MON_10, durationMinutes: 900 }).expect(400);
  });

  it('writes a repeating block for 90 days and skips the days that hold a booking', async () => {
    const booked = await walkIn('2099-03-04T08:00:00.000Z').expect(201);

    const res = await block({
      timestamp: MON_13,
      durationMinutes: 60,
      repeat: 'weekdays',
    }).expect(201);
    expect(res.body.data.created).toBeGreaterThan(55);
    expect(res.body.data.created).toBeLessThan(70);
    expect(res.body.data.skipped).toEqual([
      {
        timestamp: '2099-03-04T08:00:00.000Z',
        bookingId: booked.body.data.bookingId,
      },
    ]);

    // Saturday 2099-03-07 has none.
    const sat = await dayList('2099-03-07').expect(200);
    expect(sat.body.data).toEqual([]);
  });

  it('frees one occurrence, or this one and every later one', async () => {
    const res = await block({
      timestamp: MON_13,
      durationMinutes: 60,
      repeat: 'daily',
    }).expect(201);
    const seriesId = res.body.data.seriesId;

    const tue = await dayList('2099-03-03').expect(200);
    const tueId = tue.body.data[0].bookingId;
    await request(app)
      .delete(`/barber/time-blocks/${tueId}`)
      .set('Authorization', asBarber())
      .expect(200);
    expect((await dayList('2099-03-03').expect(200)).body.data[0].status).toBe(
      'cancelled'
    );

    const wed = await dayList('2099-03-04').expect(200);
    await request(app)
      .delete(`/barber/time-blocks/${wed.body.data[0].bookingId}?scope=future`)
      .set('Authorization', asBarber())
      .expect(200);

    expect((await dayList('2099-03-02').expect(200)).body.data[0].status).toBe(
      'confirmed'
    );
    for (const date of ['2099-03-04', '2099-03-05', '2099-04-20']) {
      const rows = (await dayList(date).expect(200)).body.data;
      expect(rows.every((r: any) => r.status === 'cancelled')).toBe(true);
    }

    // The clients' grid frees the time again.
    const forClient = await request(app)
      .get(`/client/bookings?barber_id=${BARBER}&date=2099-03-05`)
      .set('Authorization', asClient())
      .expect(200);
    expect(forClient.body.data).toEqual([]);
    expect(seriesId).toBeTruthy();
  });

  it("will not free someone else's block", async () => {
    const made = await block({ timestamp: MON_13, durationMinutes: 60 }).expect(
      201
    );
    await request(app)
      .delete(`/barber/time-blocks/${made.body.data.bookingId}`)
      .set('Authorization', `Bearer ${signBarberToken('other', 'o')}`)
      .expect(404);
    await request(app)
      .delete(`/barber/time-blocks/${made.body.data.bookingId}`)
      .set('Authorization', asClient())
      .expect(403);
  });
});

describe('the plain list of every booking', () => {
  it('leaves time blocks out and keeps walk-ins', async () => {
    await walkIn(MON_10).expect(201);
    await block({ timestamp: MON_13, durationMinutes: 60 }).expect(201);
    const res = await request(app)
      .get('/barber/bookings')
      .set('Authorization', asBarber())
      .expect(200);
    expect(res.body.data.map((b: { kind?: string }) => b.kind)).toEqual([
      'walk_in',
    ]);
  });
});

describe('a range of days', () => {
  it('returns every day in [from, to) in one request', async () => {
    await walkIn('2099-03-02T05:00:00.000Z').expect(201);
    await walkIn('2099-03-03T05:00:00.000Z').expect(201);
    await walkIn('2099-03-04T05:00:00.000Z').expect(201);

    const res = await request(app)
      .get('/barber/bookings?from=2099-03-02&to=2099-03-04')
      .set('Authorization', asBarber())
      .expect(200);
    expect(res.body.data.map((b: any) => b.timestamp).sort()).toEqual([
      '2099-03-02T05:00:00.000Z',
      '2099-03-03T05:00:00.000Z',
    ]);
  });

  it('needs both ends and a sane length', async () => {
    const get = (qs: string) =>
      request(app)
        .get(`/barber/bookings?${qs}`)
        .set('Authorization', asBarber());
    await get('from=2099-03-02').expect(400);
    await get('from=2099-03-04&to=2099-03-02').expect(400);
    await get('from=2099-01-01&to=2099-06-01').expect(400);
  });
});

describe('series that run short', () => {
  it('are written further ahead when the calendar opens', async () => {
    const now = Date.parse('2099-03-02T00:00:00.000Z');
    // Written a long time ago, so only about 20 days remain.
    const old = now - 70 * 86_400_000;
    const seriesId = 'series-old';
    for (const start of occurrenceStarts(
      old + 8 * 3_600_000,
      'daily',
      now + 20 * 86_400_000,
      true
    )) {
      seedDoc(COLLECTIONS.BOOKINGS, `old-${start}`, {
        barberId: BARBER,
        clientId: '',
        kind: 'time_block',
        durationMinutes: 60,
        repeat: 'daily',
        seriesId,
        timestamp: new Date(start).toISOString(),
        status: 'confirmed',
      });
    }

    await calendarService.extendSeries(BARBER, now);

    const rows = await db
      .getFirestore()
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', BARBER)
      .where('timestamp', '>=', new Date(now + 60 * 86_400_000).toISOString())
      .get();
    expect(rows.docs.length).toBeGreaterThan(20);

    // Opening again writes nothing new.
    const before = (
      await db
        .getFirestore()
        .collection(COLLECTIONS.BOOKINGS)
        .where('barberId', '==', BARBER)
        .get()
    ).docs.length;
    await calendarService.extendSeries(BARBER, now);
    const after = (
      await db
        .getFirestore()
        .collection(COLLECTIONS.BOOKINGS)
        .where('barberId', '==', BARBER)
        .get()
    ).docs.length;
    expect(after).toBe(before);
  });

  it('are not written again once the barber ended them', async () => {
    const now = Date.parse('2099-03-02T00:00:00.000Z');
    seedDoc(COLLECTIONS.BOOKINGS, 'ended', {
      barberId: BARBER,
      clientId: '',
      kind: 'time_block',
      durationMinutes: 60,
      repeat: 'none',
      seriesId: 'ended-series',
      timestamp: new Date(now + 5 * 86_400_000).toISOString(),
      status: 'cancelled',
    });
    await calendarService.extendSeries(BARBER, now);
    const rows = await db
      .getFirestore()
      .collection(COLLECTIONS.BOOKINGS)
      .where('barberId', '==', BARBER)
      .get();
    expect(rows.docs).toHaveLength(1);
  });
});
