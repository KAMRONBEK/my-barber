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
import { notificationService } from '../../services/notificationService';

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

  describe('broadcasts', () => {
    const person = (extra: Record<string, unknown>) => ({
      password: 'hash',
      firstName: 'A',
      lastName: 'B',
      phone: '1',
      images: [],
      ...extra,
    });
    const tok = (n: string) => `ExponentPushToken[${n}]`;

    let push: jest.SpyInstance;

    beforeEach(() => {
      push = jest.spyOn(notificationService, 'sendNotification');
      // Barbers: one with no status (old account), one approved, one waiting, one rejected.
      seedDoc(
        COLLECTIONS.BARBERS,
        'bo',
        person({ id: 'bo', username: 'bo', locale: 'ru', deviceId: tok('bo') })
      );
      seedDoc(
        COLLECTIONS.BARBERS,
        'ba',
        person({
          id: 'ba',
          username: 'ba',
          approvalStatus: 'approved',
          deviceId: tok('ba'),
        })
      );
      seedDoc(
        COLLECTIONS.BARBERS,
        'bp',
        person({
          id: 'bp',
          username: 'bp',
          approvalStatus: 'pending',
          deviceId: tok('bp'),
        })
      );
      seedDoc(
        COLLECTIONS.BARBERS,
        'br',
        person({
          id: 'br',
          username: 'br',
          approvalStatus: 'rejected',
          deviceId: tok('br'),
        })
      );
      // Clients: one with a device, one blocked, one without a device.
      seedDoc(
        COLLECTIONS.CLIENTS,
        'c1',
        person({ id: 'c1', username: 'c1', locale: 'ru', deviceId: tok('c1') })
      );
      seedDoc(
        COLLECTIONS.CLIENTS,
        'c2',
        person({ id: 'c2', username: 'c2', blocked: true, deviceId: tok('c2') })
      );
      seedDoc(COLLECTIONS.CLIENTS, 'c3', person({ id: 'c3', username: 'c3' }));
    });
    afterEach(() => push.mockRestore());

    const asAdmin = (method: 'get' | 'post', path: string) =>
      request(app)[method](path).set('Authorization', `Bearer ${adminToken()}`);

    const text = {
      ru: { title: 'Акция', body: 'Скидка на стрижку' },
      uz: { title: 'Aksiya', body: 'Soch olishga chegirma' },
    };

    async function inbox(recipientId: string) {
      const snap = await db
        .getFirestore()
        .collection(COLLECTIONS.NOTIFICATIONS)
        .get();
      return snap.docs
        .map(d => d.data())
        .filter(r => r.recipientId === recipientId);
    }

    it('is closed to anyone who is not an admin', async () => {
      const token = signBarberToken('b-x', 'bx');
      await request(app)
        .get('/admin/broadcasts')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      await request(app)
        .post('/admin/broadcasts')
        .set('Authorization', `Bearer ${token}`)
        .send({ audience: 'all', ...text })
        .expect(403);
    });

    it('counts who would get it: approved barbers and clients who are not blocked', async () => {
      const count = async (audience: string) =>
        (await asAdmin('get', '/admin/broadcasts/audience').query({ audience }))
          .body.data;

      expect(await count('barbers')).toEqual({ recipients: 2, devices: 2 });
      expect(await count('clients')).toEqual({ recipients: 2, devices: 1 });
      expect(await count('all')).toEqual({ recipients: 4, devices: 3 });
      await asAdmin('get', '/admin/broadcasts/audience')
        .query({ audience: 'nobody' })
        .expect(400);
    });

    it('puts the message in each inbox in their language and pushes it to each device', async () => {
      const res = await asAdmin('post', '/admin/broadcasts').send({
        audience: 'all',
        ...text,
      });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        audience: 'all',
        recipients: 4,
        devices: 3,
        accepted: 3,
        rejected: 0,
      });

      expect((await inbox('bo'))[0]).toMatchObject({
        title: 'Акция',
        type: 'system',
        recipientType: 'barber',
      });
      expect((await inbox('ba'))[0].title).toBe('Aksiya');
      expect((await inbox('c1'))[0].title).toBe('Акция');
      expect((await inbox('c3'))[0].title).toBe('Aksiya');

      const sent = push.mock.calls.map(([m]) => ({
        title: m.title,
        to: [...(m.to as string[])].sort(),
      }));
      expect(sent).toHaveLength(2);
      expect(sent).toContainEqual({
        title: 'Акция',
        to: [tok('bo'), tok('c1')].sort(),
      });
      expect(sent).toContainEqual({ title: 'Aksiya', to: [tok('ba')] });
    });

    it('leaves out barbers who are not approved and clients who are blocked', async () => {
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'all', ...text })
        .expect(201);

      for (const id of ['bp', 'br', 'c2'])
        expect(await inbox(id)).toHaveLength(0);
      const tokens = push.mock.calls.flatMap(([m]) => m.to as string[]);
      expect(tokens).not.toContain(tok('bp'));
      expect(tokens).not.toContain(tok('c2'));
    });

    it('sends to one group only', async () => {
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'clients', ...text })
        .expect(201);

      expect(await inbox('ba')).toHaveLength(0);
      expect(await inbox('c1')).toHaveLength(1);
    });

    it('gives everyone the one language when only one was written', async () => {
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'barbers', uz: text.uz })
        .expect(201);

      expect((await inbox('bo'))[0].title).toBe('Aksiya');
      expect((await inbox('ba'))[0].title).toBe('Aksiya');
    });

    it('refuses a message with no text, half a text or too much text', async () => {
      const send = (payload: object) =>
        asAdmin('post', '/admin/broadcasts').send({
          audience: 'all',
          ...payload,
        });

      await send({}).expect(400);
      await send({ ru: { title: 'Only title' } }).expect(400);
      await send({ ru: { title: 'x'.repeat(66), body: 'ok' } }).expect(400);
      await send({ uz: { title: 'ok', body: 'y'.repeat(241) } }).expect(400);
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'nobody', ...text })
        .expect(400);
      expect(push).not.toHaveBeenCalled();
    });

    it('refuses the same message to the same people twice in a row', async () => {
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'all', ...text })
        .expect(201);

      const again = await asAdmin('post', '/admin/broadcasts').send({
        audience: 'all',
        ...text,
      });
      expect(again.status).toBe(409);
      expect(await inbox('c1')).toHaveLength(1);

      // Another group, or another text, is a different message.
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'barbers', ...text })
        .expect(201);
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'all', ru: { title: 'Другое', body: 'Текст' } })
        .expect(201);
    });

    it('keeps a history, newest first, with who sent it', async () => {
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'clients', ...text })
        .expect(201);
      await asAdmin('post', '/admin/broadcasts')
        .send({ audience: 'barbers', ru: { title: 'Позже', body: 'Второе' } })
        .expect(201);

      const res = await asAdmin('get', '/admin/broadcasts');

      expect(
        res.body.data.map((r: { audience: string }) => r.audience)
      ).toEqual(['barbers', 'clients']);
      expect(res.body.data[0]).toMatchObject({
        createdBy: 'admin-b1',
        recipients: 2,
        ru: { title: 'Позже' },
      });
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
