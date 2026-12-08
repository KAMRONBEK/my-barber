/* eslint-env jest */
/**
 * @jest-environment node
 */
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../../appFactory';
import { signBarberToken, signClientToken } from '../support/authHelpers';
import { COLLECTIONS, db } from '../../config/database';
import { seedDoc } from '../support/mockFirestore';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: jest.fn(() =>
      Promise.reject(new Error('not a Firebase ID token'))
    ),
  }),
}));

const app = createApp();

describe('Admin API', () => {
  const prevAllow = process.env.ADMIN_UID_ALLOWLIST;
  const prevKey = process.env.ADMIN_API_KEY;

  beforeEach(() => {
    process.env.ADMIN_UID_ALLOWLIST = 'admin-b1';
    delete process.env.ADMIN_API_KEY;
  });

  afterEach(() => {
    process.env.ADMIN_UID_ALLOWLIST = prevAllow;
    process.env.ADMIN_API_KEY = prevKey;
  });

  function adminToken(): string {
    return signBarberToken('admin-b1', 'admin_user');
  }

  it('GET /admin/barbers returns 403 for valid non-admin JWT', async () => {
    const res = await request(app)
      .get('/admin/barbers')
      .set('Authorization', `Bearer ${signBarberToken('other-b', 'x')}`);
    expect(res.status).toBe(403);
    expect(res.body.ok).toBe(false);
  });

  it('GET /admin/barbers returns 403 for client JWT not in allowlist', async () => {
    const res = await request(app)
      .get('/admin/barbers')
      .set('Authorization', `Bearer ${signClientToken('c1', 'c')}`);
    expect(res.status).toBe(403);
  });

  it('GET /admin/barbers returns 401 without Authorization', async () => {
    const res = await request(app).get('/admin/barbers');
    expect(res.status).toBe(401);
  });

  it('GET /admin/barbers returns 200 and paginated barbers for allowlisted admin', async () => {
    seedDoc(COLLECTIONS.BARBERS, 'adm-b1', {
      id: 'adm-b1',
      username: 'u1',
      password: 'hash',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      location: { latitude: '0', longitude: '0' },
      birthDate: '1990-01-01',
      workingHours: '9-5',
      images: [],
      approvalStatus: 'pending',
    });
    const res = await request(app)
      .get('/admin/barbers')
      .query({ limit: 10, page: 0 })
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.barbers).toHaveLength(1);
    expect(res.body.data.barbers[0].password).toBeUndefined();
    expect(res.body.data.barbers[0].approvalStatus).toBe('pending');
  });

  it('PATCH /admin/barbers/:id/approval updates pending barber to approved', async () => {
    seedDoc(COLLECTIONS.BARBERS, 'adm-b2', {
      id: 'adm-b2',
      username: 'u2',
      password: 'hash',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      location: { latitude: '0', longitude: '0' },
      birthDate: '1990-01-01',
      workingHours: '9-5',
      images: [],
      approvalStatus: 'pending',
    });
    const res = await request(app)
      .patch('/admin/barbers/adm-b2/approval')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ status: 'approved', message: 'Welcome' });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.approvalStatus).toBe('approved');
    expect(res.body.data.approvalMessage).toBe('Welcome');
  });

  it('PATCH /admin/barbers/:id/approval returns 400 for invalid body', async () => {
    seedDoc(COLLECTIONS.BARBERS, 'adm-b3', {
      id: 'adm-b3',
      username: 'u3',
      password: 'hash',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      location: { latitude: '0', longitude: '0' },
      birthDate: '1990-01-01',
      workingHours: '9-5',
      images: [],
      approvalStatus: 'pending',
    });
    const res = await request(app)
      .patch('/admin/barbers/adm-b3/approval')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ status: 'not-a-status' });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });

  it('PATCH /admin/barbers/:id/approval returns 400 when transition is not allowed', async () => {
    seedDoc(COLLECTIONS.BARBERS, 'adm-b4', {
      id: 'adm-b4',
      username: 'u4',
      password: 'hash',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      location: { latitude: '0', longitude: '0' },
      birthDate: '1990-01-01',
      workingHours: '9-5',
      images: [],
      approvalStatus: 'invalid_state',
    });
    const res = await request(app)
      .patch('/admin/barbers/adm-b4/approval')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ status: 'approved' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Cannot change approval/);
  });

  it('GET /admin/barbers/:id returns 404 when missing', async () => {
    const res = await request(app)
      .get('/admin/barbers/does-not-exist')
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(res.status).toBe(404);
  });

  it('PATCH /admin/barbers/:id/approval returns 404 when barber missing', async () => {
    const res = await request(app)
      .patch('/admin/barbers/missing/approval')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ status: 'approved' });
    expect(res.status).toBe(404);
  });

  it('GET /admin/stats/summary returns counts', async () => {
    seedDoc(COLLECTIONS.BARBERS, 'st-b1', {
      id: 'st-b1',
      username: 's1',
      password: 'h',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      location: { latitude: '0', longitude: '0' },
      birthDate: '1990-01-01',
      workingHours: '9-5',
      images: [],
      approvalStatus: 'pending',
    });
    const t = new Date().toISOString();
    seedDoc(COLLECTIONS.BOOKINGS, 'st-o1', {
      id: 'st-o1',
      barberId: 'st-b1',
      clientId: 'c1',
      timestamp: t,
    });
    const res = await request(app)
      .get('/admin/stats/summary')
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.barbersByApprovalStatus.pending).toBe(1);
    expect(res.body.data.bookingsLast7Days).toBeGreaterThanOrEqual(1);
  });

  it('GET/PUT /admin/content/banner roundtrip', async () => {
    const getEmpty = await request(app)
      .get('/admin/content/banner')
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(getEmpty.status).toBe(200);

    const put = await request(app)
      .put('/admin/content/banner')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ title: 'Hi', active: true });
    expect(put.status).toBe(200);
    expect(put.body.data.title).toBe('Hi');

    const get2 = await request(app)
      .get('/admin/content/banner')
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(get2.body.data.title).toBe('Hi');
  });

  describe('moderation of barbers', () => {
    function seedBarber(id: string, extra: Record<string, unknown> = {}) {
      seedDoc(COLLECTIONS.BARBERS, id, {
        id,
        username: `u-${id}`,
        password: 'hash',
        firstName: 'A',
        lastName: 'B',
        phone: '1',
        location: { latitude: '0', longitude: '0' },
        birthDate: '1990-01-01',
        workingHours: '9-5',
        images: [],
        ...extra,
      });
    }

    async function inboxOf(recipientId: string) {
      const snap = await db
        .getFirestore()
        .collection(COLLECTIONS.NOTIFICATIONS)
        .get();
      return snap.docs
        .map(d => d.data())
        .filter(row => row.recipientId === recipientId);
    }

    it('lists a barber who never had a status under "approved"', async () => {
      seedBarber('old-1');
      seedBarber('new-1', { approvalStatus: 'approved' });
      seedBarber('wait-1', { approvalStatus: 'pending' });

      const res = await request(app)
        .get('/admin/barbers')
        .query({ approvalStatus: 'approved', limit: 10, page: 0 })
        .set('Authorization', `Bearer ${adminToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.total).toBe(2);
      expect(
        res.body.data.barbers.map((b: { id: string }) => b.id).sort()
      ).toEqual(['new-1', 'old-1']);
    });

    it('pages the "approved" list without losing or repeating anyone', async () => {
      seedBarber('p-1');
      seedBarber('p-2', { approvalStatus: 'approved' });
      seedBarber('p-3');

      const ids: string[] = [];
      for (const page of [0, 1]) {
        const res = await request(app)
          .get('/admin/barbers')
          .query({ approvalStatus: 'approved', limit: 2, page })
          .set('Authorization', `Bearer ${adminToken()}`);
        expect(res.body.data.total).toBe(3);
        ids.push(...res.body.data.barbers.map((b: { id: string }) => b.id));
      }
      expect(ids.sort()).toEqual(['p-1', 'p-2', 'p-3']);
    });

    it('counts a barber without a status as approved in the stats', async () => {
      seedBarber('s-old');
      seedBarber('s-wait', { approvalStatus: 'pending' });

      const res = await request(app)
        .get('/admin/stats/summary')
        .set('Authorization', `Bearer ${adminToken()}`);

      expect(res.body.data.barbersByApprovalStatus.approved).toBe(1);
      expect(res.body.data.barbersByApprovalStatus.pending).toBe(1);
      expect(res.body.data.barbersByApprovalStatus.unknown).toBe(0);
    });

    it('keeps who decided and when, and shows it in the list', async () => {
      seedBarber('d-1', { approvalStatus: 'pending' });

      await request(app)
        .patch('/admin/barbers/d-1/approval')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'approved' })
        .expect(200);

      const res = await request(app)
        .get('/admin/barbers')
        .query({ approvalStatus: 'approved', limit: 10, page: 0 })
        .set('Authorization', `Bearer ${adminToken()}`);
      const row = res.body.data.barbers[0];
      expect(row.approvalDecidedBy).toBe('admin-b1');
      expect(new Date(row.approvalDecidedAt).getTime()).toBeGreaterThan(0);
    });

    it('tells the barber about the decision in their language, with the note', async () => {
      seedBarber('n-ru', { approvalStatus: 'pending', locale: 'ru' });
      seedBarber('n-uz', { approvalStatus: 'pending' });

      await request(app)
        .patch('/admin/barbers/n-ru/approval')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'rejected', message: 'Нужно фото салона' })
        .expect(200);
      await request(app)
        .patch('/admin/barbers/n-uz/approval')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'approved' })
        .expect(200);

      const [ru] = await inboxOf('n-ru');
      expect(ru.title).toBe('Заявка отклонена');
      expect(ru.body).toBe('Ваша заявка отклонена. Нужно фото салона');
      expect(ru.recipientType).toBe('barber');

      const [uz] = await inboxOf('n-uz');
      expect(uz.title).toBe('Hisobingiz tasdiqlandi');
    });

    it('does not tell anyone when the decision is refused', async () => {
      seedBarber('r-1', { approvalStatus: 'invalid_state' });

      await request(app)
        .patch('/admin/barbers/r-1/approval')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'approved' })
        .expect(400);

      expect(await inboxOf('r-1')).toHaveLength(0);
    });

    it('does not tell the barber twice when the same status is saved again', async () => {
      seedBarber('t-1', { approvalStatus: 'pending' });
      const decide = (message?: string) =>
        request(app)
          .patch('/admin/barbers/t-1/approval')
          .set('Authorization', `Bearer ${adminToken()}`)
          .send({ status: 'approved', message })
          .expect(200);

      await decide();
      await decide('Welcome');

      expect(await inboxOf('t-1')).toHaveLength(1);
    });
  });

  describe('POST /admin/login', () => {
    const prev = process.env.ADMIN_USERS;

    beforeEach(() => {
      process.env.ADMIN_USERS = [
        `boss:${bcrypt.hashSync('right-password', 4)}`,
        `second:${bcrypt.hashSync('other-password', 4)}`,
      ].join(',');
    });
    afterEach(() => {
      if (prev === undefined) delete process.env.ADMIN_USERS;
      else process.env.ADMIN_USERS = prev;
    });

    it('lets every listed admin in, each with their own password', async () => {
      const second = await request(app)
        .post('/admin/login')
        .send({ username: 'second', password: 'other-password' });
      expect(second.status).toBe(200);
      const crossed = await request(app)
        .post('/admin/login')
        .send({ username: 'second', password: 'right-password' });
      expect(crossed.status).toBe(401);
    });

    it('gives a token that opens the admin routes', async () => {
      const login = await request(app)
        .post('/admin/login')
        .send({ username: 'Boss', password: 'right-password' });
      expect(login.status).toBe(200);
      const token = login.body.data.token as string;
      const res = await request(app)
        .get('/admin/stats/summary')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });

    it('refuses a wrong password and a wrong login the same way', async () => {
      const badPassword = await request(app)
        .post('/admin/login')
        .send({ username: 'boss', password: 'nope' });
      const badLogin = await request(app)
        .post('/admin/login')
        .send({ username: 'someone', password: 'right-password' });
      expect(badPassword.status).toBe(401);
      expect(badLogin.status).toBe(401);
      expect(badLogin.body).toEqual(badPassword.body);
    });

    it('refuses everything when no admin login is configured', async () => {
      delete process.env.ADMIN_USERS;
      const res = await request(app)
        .post('/admin/login')
        .send({ username: 'boss', password: 'right-password' });
      expect(res.status).toBe(401);
    });

    it('asks for both fields', async () => {
      const res = await request(app)
        .post('/admin/login')
        .send({ username: 'boss' });
      expect(res.status).toBe(400);
    });

    it('does not let a barber token pass as an admin session', async () => {
      const res = await request(app)
        .get('/admin/stats/summary')
        .set('Authorization', `Bearer ${signBarberToken('boss', 'boss')}`);
      expect(res.status).toBe(403);
    });
  });
});
