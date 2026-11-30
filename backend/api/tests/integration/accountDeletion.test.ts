/* eslint-env jest */
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../../appFactory';
import { COLLECTIONS, db } from '../../config/database';
import { seedDoc } from '../support/mockFirestore';
import { signBarberToken, signClientToken } from '../support/authHelpers';

const app = createApp();
const PASSWORD = 'DevTest12345';
const FUTURE = '2099-03-02T05:00:00.000Z';
const PAST = '2020-03-02T05:00:00.000Z';

async function exists(collection: string, id: string): Promise<boolean> {
  const snap = await db.getFirestore().collection(collection).doc(id).get();
  return snap.exists;
}

async function field(collection: string, id: string, name: string) {
  const snap = await db.getFirestore().collection(collection).doc(id).get();
  return (snap.data() as Record<string, unknown>)[name];
}

function seedClient(id: string) {
  seedDoc(COLLECTIONS.CLIENTS, id, {
    username: `login_${id}`,
    password: bcrypt.hashSync(PASSWORD, 4),
    firstName: 'Carl',
    lastName: 'Client',
  });
  seedDoc(COLLECTIONS.USERNAMES, `client:login_${id}`, { userId: id });
}

function seedBarber(id: string, extra: Record<string, unknown> = {}) {
  seedDoc(COLLECTIONS.BARBERS, id, {
    username: `login_${id}`,
    password: bcrypt.hashSync(PASSWORD, 4),
    firstName: 'Bob',
    lastName: 'Barber',
    images: [],
    approvalStatus: 'approved',
    ...extra,
  });
  seedDoc(COLLECTIONS.USERNAMES, `barber:login_${id}`, { userId: id });
}

function seedBooking(
  id: string,
  clientId: string,
  barberId: string,
  extra = {}
) {
  seedDoc(COLLECTIONS.BOOKINGS, id, {
    clientId,
    barberId,
    timestamp: FUTURE,
    status: 'confirmed',
    updatedAt: new Date(),
    ...extra,
  });
}

describe('POST /auth/delete-account', () => {
  it('needs a token', async () => {
    const res = await request(app)
      .post('/auth/delete-account')
      .send({ password: PASSWORD });
    expect(res.status).toBe(401);
  });

  it('needs the password', async () => {
    seedClient('c1');
    const res = await request(app)
      .post('/auth/delete-account')
      .set('Authorization', `Bearer ${signClientToken('c1')}`)
      .send({});
    expect(res.status).toBe(400);
    expect(await exists(COLLECTIONS.CLIENTS, 'c1')).toBe(true);
  });

  it('keeps the account when the password is wrong', async () => {
    seedClient('c2');
    const res = await request(app)
      .post('/auth/delete-account')
      .set('Authorization', `Bearer ${signClientToken('c2')}`)
      .send({ password: 'not-the-password' });
    expect(res.status).toBe(401);
    expect(await exists(COLLECTIONS.CLIENTS, 'c2')).toBe(true);
  });

  it('deletes a client and what belongs to them', async () => {
    seedClient('c3');
    seedClient('c-other');
    seedBarber('b3', { ratingAverage: 4, ratingCount: 2 });
    seedDoc(COLLECTIONS.FAVORITES, 'c3_b3', { clientId: 'c3', barberId: 'b3' });
    seedDoc(COLLECTIONS.FAVORITES, 'c-other_b3', {
      clientId: 'c-other',
      barberId: 'b3',
    });
    seedDoc(COLLECTIONS.NOTIFICATIONS, 'n1', { recipientId: 'c3' });
    seedDoc(COLLECTIONS.BLOCKS, 'bl1', { blockerId: 'c3', blockedId: 'x' });
    seedBooking('upcoming', 'c3', 'b3');
    seedBooking('finished', 'c3', 'b3', {
      timestamp: PAST,
      status: 'completed',
    });
    seedDoc(COLLECTIONS.REVIEWS, 'finished', {
      bookingId: 'finished',
      barberId: 'b3',
      clientId: 'c3',
      rating: 5,
      comment: 'great',
    });

    const res = await request(app)
      .post('/auth/delete-account')
      .set('Authorization', `Bearer ${signClientToken('c3')}`)
      .send({ password: PASSWORD });

    expect(res.status).toBe(200);
    expect(await exists(COLLECTIONS.CLIENTS, 'c3')).toBe(false);
    expect(await exists(COLLECTIONS.USERNAMES, 'client:login_c3')).toBe(false);
    expect(await exists(COLLECTIONS.FAVORITES, 'c3_b3')).toBe(false);
    expect(await exists(COLLECTIONS.NOTIFICATIONS, 'n1')).toBe(false);
    expect(await exists(COLLECTIONS.BLOCKS, 'bl1')).toBe(false);
    expect(await exists(COLLECTIONS.REVIEWS, 'finished')).toBe(false);

    // The barber's rating no longer counts the deleted review: (4*2 - 5) / 1.
    expect(await field(COLLECTIONS.BARBERS, 'b3', 'ratingCount')).toBe(1);
    expect(await field(COLLECTIONS.BARBERS, 'b3', 'ratingAverage')).toBe(3);

    // Other people's data is untouched.
    expect(await exists(COLLECTIONS.CLIENTS, 'c-other')).toBe(true);
    expect(await exists(COLLECTIONS.FAVORITES, 'c-other_b3')).toBe(true);

    // The upcoming booking is cancelled, the finished one stays.
    expect(await field(COLLECTIONS.BOOKINGS, 'upcoming', 'status')).toBe(
      'cancelled'
    );
    expect(await field(COLLECTIONS.BOOKINGS, 'upcoming', 'cancelledBy')).toBe(
      'client'
    );
    expect(await field(COLLECTIONS.BOOKINGS, 'finished', 'status')).toBe(
      'completed'
    );
  });

  it('deletes a barber, their reviews and cancels upcoming bookings', async () => {
    seedBarber('b4');
    seedClient('c4');
    seedDoc(COLLECTIONS.FAVORITES, 'c4_b4', { clientId: 'c4', barberId: 'b4' });
    seedDoc(COLLECTIONS.REVIEWS, 'r4', { barberId: 'b4', clientId: 'c4' });
    seedBooking('b4-upcoming', 'c4', 'b4', { status: 'pending_confirmation' });

    const res = await request(app)
      .post('/auth/delete-account')
      .set('Authorization', `Bearer ${signBarberToken('b4')}`)
      .send({ password: PASSWORD });

    expect(res.status).toBe(200);
    expect(await exists(COLLECTIONS.BARBERS, 'b4')).toBe(false);
    expect(await exists(COLLECTIONS.USERNAMES, 'barber:login_b4')).toBe(false);
    expect(await exists(COLLECTIONS.FAVORITES, 'c4_b4')).toBe(false);
    expect(await exists(COLLECTIONS.REVIEWS, 'r4')).toBe(false);
    expect(await field(COLLECTIONS.BOOKINGS, 'b4-upcoming', 'status')).toBe(
      'cancelled'
    );
    expect(await exists(COLLECTIONS.CLIENTS, 'c4')).toBe(true);
  });

  it('frees the username for a new account', async () => {
    seedClient('c5');
    await request(app)
      .post('/auth/delete-account')
      .set('Authorization', `Bearer ${signClientToken('c5')}`)
      .send({ password: PASSWORD })
      .expect(200);

    const lock = await db
      .getFirestore()
      .collection(COLLECTIONS.USERNAMES)
      .doc('client:login_c5')
      .get();
    expect(lock.exists).toBe(false);
  });
});
