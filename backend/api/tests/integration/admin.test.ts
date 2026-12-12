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
      expect(ru.body).toBe(
        'Администратор не одобрил аккаунт. Нужно фото салона'
      );
      expect(ru.recipientType).toBe('barber');

      const [uz] = await inboxOf('n-uz');
      expect(uz.title).toBe('Akkaunt tasdiqlandi');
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

  describe('reports', () => {
    function seedPerson(
      collection: string,
      id: string,
      firstName: string,
      lastName: string
    ) {
      seedDoc(collection, id, {
        id,
        username: `u-${id}`,
        password: 'hash',
        firstName,
        lastName,
        phone: '1',
        images: [],
      });
    }

    function seedReport(id: string, extra: Record<string, unknown> = {}) {
      seedDoc(COLLECTIONS.REPORTS, id, {
        id,
        reporterId: 'rc-1',
        reporterType: 'client',
        targetType: 'barber',
        targetId: 'rb-1',
        reason: 'spam',
        description: 'Sends ads',
        attachments: [],
        status: 'submitted',
        createdAt: new Date('2026-12-01T10:00:00Z'),
        ...extra,
      });
    }

    const get = (path: string, query: Record<string, unknown> = {}) =>
      request(app)
        .get(path)
        .query(query)
        .set('Authorization', `Bearer ${adminToken()}`);

    beforeEach(() => {
      seedPerson(COLLECTIONS.CLIENTS, 'rc-1', 'Aziz', 'Karimov');
      seedPerson(COLLECTIONS.BARBERS, 'rb-1', 'Bobur', 'Rustamov');
    });

    it('is closed to anyone who is not an admin', async () => {
      await request(app)
        .get('/admin/reports')
        .set('Authorization', `Bearer ${signBarberToken('b-x', 'bx')}`)
        .expect(403);
    });

    it('lists reports newest first with who reported whom', async () => {
      seedReport('old', { createdAt: new Date('2026-11-01T10:00:00Z') });
      seedReport('new', {
        createdAt: new Date('2026-12-05T10:00:00Z'),
        reporterType: 'barber',
        reporterId: 'rb-1',
        targetType: 'client',
        targetId: 'rc-1',
      });

      const res = await get('/admin/reports');

      expect(res.status).toBe(200);
      expect(res.body.data.total).toBe(2);
      const [first, second] = res.body.data.reports;
      expect(first.id).toBe('new');
      expect(first.reporter).toEqual({
        id: 'rb-1',
        type: 'barber',
        name: 'Bobur Rustamov',
      });
      expect(first.target.label).toBe('Aziz Karimov');
      expect(second.id).toBe('old');
      expect(second.target).toEqual({
        type: 'barber',
        id: 'rb-1',
        label: 'Bobur Rustamov',
      });
      expect(second.createdAt).toBe('2026-11-01T10:00:00.000Z');
    });

    it('filters by status and pages the result', async () => {
      seedReport('a', { createdAt: new Date('2026-12-01T10:00:00Z') });
      seedReport('b', { createdAt: new Date('2026-12-02T10:00:00Z') });
      seedReport('c', { createdAt: new Date('2026-12-03T10:00:00Z') });
      seedReport('d', { status: 'resolved' });

      const first = await get('/admin/reports', {
        status: 'submitted',
        limit: 2,
        page: 0,
      });
      const second = await get('/admin/reports', {
        status: 'submitted',
        limit: 2,
        page: 1,
      });

      expect(first.body.data.total).toBe(3);
      expect(first.body.data.reports.map((r: { id: string }) => r.id)).toEqual([
        'c',
        'b',
      ]);
      expect(second.body.data.reports.map((r: { id: string }) => r.id)).toEqual(
        ['a']
      );
    });

    it('treats a report without a status as new', async () => {
      seedReport('legacy', { status: undefined });

      const res = await get('/admin/reports', { status: 'submitted' });

      expect(res.body.data.total).toBe(1);
      expect(res.body.data.reports[0].status).toBe('submitted');
    });

    it('refuses an unknown status filter', async () => {
      await get('/admin/reports', { status: 'bogus' }).expect(400);
    });

    it('moves a report on and keeps the note, the admin and the time', async () => {
      seedReport('r1');

      const res = await request(app)
        .patch('/admin/reports/r1')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'resolved', note: '  Barber warned  ' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('resolved');
      expect(res.body.data.note).toBe('Barber warned');
      expect(res.body.data.handledBy).toBe('admin-b1');
      expect(new Date(res.body.data.handledAt).getTime()).toBeGreaterThan(0);

      const list = await get('/admin/reports', { status: 'resolved' });
      expect(list.body.data.reports[0].note).toBe('Barber warned');
    });

    it('answers 404 for a report that is not there and 400 for a bad status', async () => {
      await request(app)
        .patch('/admin/reports/nope')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'resolved' })
        .expect(404);
      seedReport('r2');
      await request(app)
        .patch('/admin/reports/r2')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ status: 'deleted' })
        .expect(400);
    });

    it('counts only untouched reports as new in the stats', async () => {
      seedReport('n1');
      seedReport('n2');
      seedReport('n3', { status: 'in_review' });

      const res = await get('/admin/stats/summary');

      expect(res.body.data.reportsNew).toBe(2);
    });
  });

  describe('clients and bookings', () => {
    function seedClient(
      id: string,
      firstName: string,
      lastName: string,
      phone: string,
      createdAt: string
    ) {
      seedDoc(COLLECTIONS.CLIENTS, id, {
        id,
        username: phone.replace('+', ''),
        password: 'hash',
        firstName,
        lastName,
        phone,
        createdAt: new Date(createdAt),
      });
    }

    function seedBarber(id: string, firstName: string, lastName: string) {
      seedDoc(COLLECTIONS.BARBERS, id, {
        id,
        username: `u-${id}`,
        password: 'hash',
        firstName,
        lastName,
        phone: '1',
        images: [],
      });
    }

    function seedBooking(id: string, extra: Record<string, unknown> = {}) {
      seedDoc(COLLECTIONS.BOOKINGS, id, {
        id,
        barberId: 'cb-1',
        clientId: 'cc-1',
        timestamp: '2026-12-01T10:00:00.000Z',
        status: 'confirmed',
        ...extra,
      });
    }

    const get = (path: string, query: Record<string, unknown> = {}) =>
      request(app)
        .get(path)
        .query(query)
        .set('Authorization', `Bearer ${adminToken()}`);

    const window = {
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-12-31T00:00:00.000Z',
    };

    beforeEach(() => {
      seedClient(
        'cc-1',
        'Aziz',
        'Karimov',
        '+998901111111',
        '2026-10-01T00:00:00Z'
      );
      seedClient(
        'cc-2',
        'Dilnoza',
        'Yusupova',
        '+998902222222',
        '2026-11-15T00:00:00Z'
      );
      seedBarber('cb-1', 'Bobur', 'Rustamov');
    });

    it('is closed to anyone who is not an admin', async () => {
      const token = signBarberToken('b-x', 'bx');
      for (const path of ['/admin/clients', '/admin/bookings']) {
        await request(app)
          .get(path)
          .set('Authorization', `Bearer ${token}`)
          .expect(403);
      }
    });

    it('lists clients newest first with how many bookings each has', async () => {
      seedBooking('k1');
      seedBooking('k2');

      const res = await get('/admin/clients');

      expect(res.status).toBe(200);
      expect(res.body.data.total).toBe(2);
      const [first, second] = res.body.data.clients;
      expect(first.id).toBe('cc-2');
      expect(first.bookingsCount).toBe(0);
      expect(second.id).toBe('cc-1');
      expect(second.bookingsCount).toBe(2);
      expect(first.password).toBeUndefined();
    });

    it('finds a client by name, phone or username, ignoring case', async () => {
      for (const q of ['karimov', 'AZIZ K', '90111', '998901111111']) {
        const res = await get('/admin/clients', { q });
        expect(res.body.data.clients.map((c: { id: string }) => c.id)).toEqual([
          'cc-1',
        ]);
      }
      const none = await get('/admin/clients', { q: 'nobody' });
      expect(none.body.data.total).toBe(0);
    });

    it('pages the client list', async () => {
      const first = await get('/admin/clients', { limit: 1, page: 0 });
      const second = await get('/admin/clients', { limit: 1, page: 1 });
      expect(first.body.data.total).toBe(2);
      expect(first.body.data.clients[0].id).toBe('cc-2');
      expect(second.body.data.clients[0].id).toBe('cc-1');
    });

    it('shows a client with their bookings, newest first, without time blocks', async () => {
      seedBooking('old', { timestamp: '2026-11-05T10:00:00.000Z' });
      seedBooking('new', { timestamp: '2026-12-02T10:00:00.000Z' });
      seedBooking('blk', {
        kind: 'time_block',
        timestamp: '2026-12-03T10:00:00.000Z',
      });

      const res = await get('/admin/clients/cc-1');

      expect(res.status).toBe(200);
      expect(res.body.data.client.firstName).toBe('Aziz');
      expect(res.body.data.client.bookingsCount).toBe(2);
      expect(res.body.data.bookings.map((b: { id: string }) => b.id)).toEqual([
        'new',
        'old',
      ]);
      expect(res.body.data.bookings[0].barber.name).toBe('Bobur Rustamov');
    });

    it('answers 404 for a client that is not there', async () => {
      await get('/admin/clients/nope').expect(404);
    });

    it('lists bookings in a period with names, newest first', async () => {
      seedBooking('b-in', { timestamp: '2026-12-01T10:00:00.000Z' });
      seedBooking('b-late', { timestamp: '2026-12-10T10:00:00.000Z' });
      seedBooking('b-out', { timestamp: '2026-09-01T10:00:00.000Z' });
      seedBooking('b-blk', {
        kind: 'time_block',
        timestamp: '2026-12-02T10:00:00.000Z',
      });

      const res = await get('/admin/bookings', window);

      expect(res.status).toBe(200);
      expect(res.body.data.total).toBe(2);
      const [first, second] = res.body.data.bookings;
      expect(first.id).toBe('b-late');
      expect(second.client).toEqual({
        id: 'cc-1',
        name: 'Aziz Karimov',
        guest: false,
      });
      expect(second.barber).toEqual({ id: 'cb-1', name: 'Bobur Rustamov' });
    });

    it('filters bookings by status, barber and client', async () => {
      seedBarber('cb-2', 'Other', 'Barber');
      seedBooking('f1', { status: 'completed' });
      seedBooking('f2', { status: 'confirmed', barberId: 'cb-2' });
      seedBooking('f3', { status: 'confirmed', clientId: 'cc-2' });

      const ids = async (q: Record<string, unknown>) =>
        (await get('/admin/bookings', { ...window, ...q })).body.data.bookings
          .map((b: { id: string }) => b.id)
          .sort();

      expect(await ids({ status: 'completed' })).toEqual(['f1']);
      expect(await ids({ barberId: 'cb-2' })).toEqual(['f2']);
      expect(await ids({ clientId: 'cc-2' })).toEqual(['f3']);
    });

    it('shows an unanswered request in the past as cancelled, like the app does', async () => {
      seedBooking('exp', { status: 'pending_confirmation' });

      const res = await get('/admin/bookings', {
        ...window,
        status: 'cancelled',
      });

      expect(res.body.data.bookings.map((b: { id: string }) => b.id)).toEqual([
        'exp',
      ]);
    });

    it('shows a walk-in by the name the barber typed', async () => {
      seedBooking('w1', { kind: 'walk_in', clientId: '', guestName: 'Mehmon' });

      const res = await get('/admin/bookings', window);

      expect(res.body.data.bookings[0].client).toEqual({
        id: undefined,
        name: 'Mehmon',
        guest: true,
      });
    });

    it('refuses a missing, backwards or too long period', async () => {
      await get('/admin/bookings').expect(400);
      await get('/admin/bookings', {
        from: window.to,
        to: window.from,
      }).expect(400);
      await get('/admin/bookings', {
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-12-31T00:00:00.000Z',
      }).expect(400);
    });

    it('deletes a client account with what hangs on it', async () => {
      seedBooking('del-b', {
        timestamp: new Date(Date.now() + 86_400_000).toISOString(),
      });

      const res = await request(app)
        .delete('/admin/clients/cc-1')
        .set('Authorization', `Bearer ${adminToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
      await get('/admin/clients/cc-1').expect(404);
      const list = await get('/admin/clients');
      expect(list.body.data.clients.map((c: { id: string }) => c.id)).toEqual([
        'cc-2',
      ]);
    });

    it('answers 404 when deleting a client that is not there', async () => {
      await request(app)
        .delete('/admin/clients/nope')
        .set('Authorization', `Bearer ${adminToken()}`)
        .expect(404);
    });
  });

  describe('blocking a client', () => {
    const phone = '+998905550001';
    let clientId: string;
    let clientToken: string;

    const asAdmin = (method: 'get' | 'patch', path: string) =>
      request(app)[method](path).set('Authorization', `Bearer ${adminToken()}`);

    const login = (password = 'secret12') =>
      request(app)
        .post('/auth/client/login')
        .send({ username: phone, password });

    const book = () =>
      request(app)
        .post('/client/bookings')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          barberId: 'any-barber',
          serviceIds: ['any-service'],
          timestamp: new Date(Date.now() + 86_400_000).toISOString(),
        });

    beforeEach(async () => {
      const reg = await request(app)
        .post('/auth/client/register')
        .send({
          password: 'secret12',
          firstName: 'Blo',
          lastName: 'Cked',
          phone,
        })
        .expect(201);
      clientToken = reg.body.token;
      clientId =
        reg.body.client?.id ??
        (await asAdmin('get', '/admin/clients')).body.data.clients[0].id;
    });

    it('shows the state in the client list and card', async () => {
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: true })
        .expect(200);

      const list = await asAdmin('get', '/admin/clients');
      expect(list.body.data.clients[0].blocked).toBe(true);
      const card = await asAdmin('get', `/admin/clients/${clientId}`);
      expect(card.body.data.client.blocked).toBe(true);
    });

    it('stops sign-in, but only for someone who knows the password', async () => {
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: true })
        .expect(200);

      const blocked = await login().expect(403);
      expect(blocked.body.error).toBe('Account blocked');
      // A wrong password must not reveal that the account exists and is blocked.
      await login('wrong-pass').expect(401);
    });

    it('stops booking and moving a booking', async () => {
      seedDoc(COLLECTIONS.BOOKINGS, 'mine', {
        id: 'mine',
        barberId: 'any-barber',
        clientId,
        timestamp: new Date(Date.now() + 5 * 86_400_000).toISOString(),
        status: 'confirmed',
      });
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: true })
        .expect(200);

      const created = await book().expect(403);
      expect(created.body.code).toBe('ACCOUNT_BLOCKED');
      const moved = await request(app)
        .post('/client/bookings/mine/reschedule')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          timestamp: new Date(Date.now() + 6 * 86_400_000).toISOString(),
        })
        .expect(403);
      expect(moved.body.code).toBe('ACCOUNT_BLOCKED');
    });

    it('still lets a blocked client cancel what they booked', async () => {
      seedDoc(COLLECTIONS.BOOKINGS, 'cancel-me', {
        id: 'cancel-me',
        barberId: 'any-barber',
        clientId,
        timestamp: new Date(Date.now() + 5 * 86_400_000).toISOString(),
        status: 'confirmed',
      });
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: true })
        .expect(200);

      const res = await request(app)
        .post('/client/bookings/cancel-me/cancel')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({});

      expect(res.body.code).not.toBe('ACCOUNT_BLOCKED');
      expect(res.status).not.toBe(403);
    });

    it('lets the client back in once unblocked', async () => {
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: true })
        .expect(200);
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: false })
        .expect(200);

      await login().expect(200);
      // It gets as far as the booking rules: there is no such barber.
      const res = await book().expect(404);
      expect(res.body.code).toBe('BARBER_NOT_AVAILABLE');
    });

    it('answers 404 for a client that is not there and 400 for a bad body', async () => {
      await asAdmin('patch', '/admin/clients/nope/block')
        .send({ blocked: true })
        .expect(404);
      await asAdmin('patch', `/admin/clients/${clientId}/block`)
        .send({ blocked: 'yes' })
        .expect(400);
    });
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
