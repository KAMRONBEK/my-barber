/* eslint-env jest */
import request from 'supertest';
import { createApp } from '../../appFactory';

const app = createApp();
const PHONE = '+998901234567';

async function verifiedToken(phone = PHONE) {
  const res = await request(app)
    .post('/auth/otp/verify')
    .send({ phone, code: '000000' });
  return res.body.data.verificationToken as string;
}

afterEach(() => {
  delete process.env.OTP_REQUIRED;
});

describe('POST /auth/otp/send', () => {
  it('accepts a phone number in any common format', async () => {
    const res = await request(app)
      .post('/auth/otp/send')
      .send({ phone: '90 123 45 67' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ phone: PHONE, mock: true });
  });

  it('rejects a phone that is not a number', async () => {
    const res = await request(app)
      .post('/auth/otp/send')
      .send({ phone: 'abc' });
    expect(res.status).toBe(400);
  });
});

describe('POST /auth/otp/verify', () => {
  it('gives a token for the mock code, for any number', async () => {
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone: PHONE, code: '000000' });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.verificationToken).toBe('string');
  });

  it('refuses a wrong code', async () => {
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone: PHONE, code: '123456' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CODE');
  });

  it('needs both fields', async () => {
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone: PHONE });
    expect(res.status).toBe(400);
  });
});

describe('registration with OTP_REQUIRED', () => {
  const client = (extra: Record<string, unknown> = {}) => ({
    firstName: 'Otp',
    phone: PHONE,
    password: 'DevTest12345',
    ...extra,
  });

  it('works without a token while the check is off', async () => {
    const res = await request(app).post('/auth/client/register').send(client());
    expect(res.status).toBe(201);
  });

  it('refuses a registration without a token once required', async () => {
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app).post('/auth/client/register').send(client());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PHONE_NOT_VERIFIED');
  });

  it('refuses a token that was issued for another number', async () => {
    process.env.OTP_REQUIRED = 'true';
    const token = await verifiedToken('+998907654321');
    const res = await request(app)
      .post('/auth/client/register')
      .send(client({ verificationToken: token }));
    expect(res.status).toBe(400);
  });

  it('accepts the token for the same number, in another format', async () => {
    process.env.OTP_REQUIRED = 'true';
    const token = await verifiedToken();
    const res = await request(app)
      .post('/auth/client/register')
      .send(client({ phone: '90 123 45 67', verificationToken: token }));
    expect(res.status).toBe(201);
  });

  it('applies to barbers too', async () => {
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app).post('/auth/barber/register').send({
      username: 'otp_barber',
      password: 'DevTest12345',
      firstName: 'Bob',
      lastName: 'Barber',
      phone: PHONE,
      location: 'Tashkent',
      birthDate: '1990-01-01',
      workingHours: '09:00 - 18:00',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PHONE_NOT_VERIFIED');
  });
});

describe('POST /auth/password/reset', () => {
  const body = (extra: Record<string, unknown> = {}) => ({
    role: 'client',
    phone: PHONE,
    newPassword: 'BrandNew12345',
    ...extra,
  });

  async function registerClient(password = 'OldPassword123') {
    await request(app)
      .post('/auth/client/register')
      .send({ firstName: 'Reset', phone: PHONE, password })
      .expect(201);
  }

  afterEach(() => {
    delete process.env.OTP_MOCK_RESET;
  });

  it('sets a new password after the code, and the old one stops working', async () => {
    await registerClient();
    const token = await verifiedToken();
    await request(app)
      .post('/auth/password/reset')
      .send(body({ verificationToken: token }))
      .expect(200);

    await request(app)
      .post('/auth/client/login')
      .send({ username: PHONE, password: 'OldPassword123' })
      .expect(401);
    await request(app)
      .post('/auth/client/login')
      .send({ username: PHONE, password: 'BrandNew12345' })
      .expect(200);
  });

  it('is refused while the mock code may not reset passwords', async () => {
    await registerClient();
    process.env.OTP_MOCK_RESET = 'false';
    const token = await verifiedToken();
    const res = await request(app)
      .post('/auth/password/reset')
      .send(body({ verificationToken: token }));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('RESET_UNAVAILABLE');
    await request(app)
      .post('/auth/client/login')
      .send({ username: PHONE, password: 'OldPassword123' })
      .expect(200);
  });

  it('refuses a token that belongs to another number', async () => {
    await registerClient();
    const token = await verifiedToken('+998907654321');
    const res = await request(app)
      .post('/auth/password/reset')
      .send(body({ verificationToken: token }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PHONE_NOT_VERIFIED');
  });

  it('answers 404 when no account has the number', async () => {
    const token = await verifiedToken();
    const res = await request(app)
      .post('/auth/password/reset')
      .send(body({ verificationToken: token }));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ACCOUNT_NOT_FOUND');
  });

  it('rejects a short password', async () => {
    const token = await verifiedToken();
    const res = await request(app)
      .post('/auth/password/reset')
      .send(body({ verificationToken: token, newPassword: 'short' }));
    expect(res.status).toBe(400);
  });
});

describe('changing the phone number', () => {
  function randomPhone() {
    const tail = String(Math.floor(1000000 + Math.random() * 8999999));
    return `+99890${tail}`;
  }

  async function newClient() {
    const phone = randomPhone();
    const res = await request(app)
      .post('/auth/client/register')
      .send({ firstName: 'Chg', phone, password: 'DevTest12345' });
    return { phone, token: res.body.token as string };
  }

  async function newBarber() {
    const phone = randomPhone();
    const res = await request(app)
      .post('/auth/barber/register')
      .send({
        username: `chg_${Math.random().toString(36).slice(2, 10)}`,
        password: 'DevTest12345',
        firstName: 'Chg',
        lastName: 'Barber',
        phone,
        location: 'Tashkent',
        birthDate: '1990-01-01',
        workingHours: '09:00 - 18:00',
      });
    return { phone, token: res.body.data.token as string };
  }

  it('lets a client change it without a token while the check is off', async () => {
    const { token } = await newClient();
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: randomPhone() });
    expect(res.status).toBe(200);
  });

  it('refuses a new number for a client without a token once required', async () => {
    const { token } = await newClient();
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: randomPhone() });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PHONE_NOT_VERIFIED');
  });

  it('accepts a client number proven by a code', async () => {
    const { token } = await newClient();
    const next = randomPhone();
    const proof = await verifiedToken(next);
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: next, verificationToken: proof });
    expect(res.status).toBe(200);
  });

  it('refuses a token that was issued for another number', async () => {
    const { token } = await newClient();
    const proof = await verifiedToken(randomPhone());
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: randomPhone(), verificationToken: proof });
    expect(res.status).toBe(400);
  });

  it('does not ask for a code when the number stays the same', async () => {
    const { token, phone } = await newClient();
    process.env.OTP_REQUIRED = 'true';
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'Renamed', phone });
    expect(res.status).toBe(200);
  });

  it('refuses a number that belongs to another client', async () => {
    const a = await newClient();
    const b = await newClient();
    const res = await request(app)
      .put('/client/update')
      .set('Authorization', `Bearer ${b.token}`)
      .send({ phone: a.phone });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Phone already registered');
  });

  it('asks a barber for a code too', async () => {
    const { token } = await newBarber();
    const next = randomPhone();
    process.env.OTP_REQUIRED = 'true';
    const refused = await request(app)
      .put('/barber/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'Chg', phone: next });
    expect(refused.status).toBe(400);
    expect(refused.body.code).toBe('PHONE_NOT_VERIFIED');

    const proof = await verifiedToken(next);
    const accepted = await request(app)
      .put('/barber/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'Chg', phone: next, verificationToken: proof });
    expect(accepted.status).toBe(200);
  });

  it('stores a barber number in the +998 form so phone sign-in finds it', async () => {
    const { token } = await newBarber();
    const digits = String(Math.floor(1000000 + Math.random() * 8999999));
    const res = await request(app)
      .put('/barber/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'Chg', phone: `90 ${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5)}` });
    expect(res.status).toBe(200);
    const me = await request(app)
      .get('/barber/getMe')
      .set('Authorization', `Bearer ${token}`);
    expect(me.body.data.barber.phone).toBe(`+99890${digits}`);
  });
});

describe('codes through Telegram', () => {
  type Reply = { ok: boolean; result?: unknown; error?: string };
  let calls: { method: string; body: Record<string, unknown> }[];
  let replies: Record<string, Reply>;
  const fetchSpy = jest.spyOn(globalThis, 'fetch');
  let phone: string;

  beforeEach(() => {
    // A fresh number each time, so the per-phone limits do not leak across tests.
    phone = `+99890${String(Math.floor(1000000 + Math.random() * 8999999))}`;
    process.env.TELEGRAM_GATEWAY_TOKEN = 'test-token';
    calls = [];
    replies = {
      checkSendAbility: { ok: true, result: { request_id: 'req-1' } },
      sendVerificationMessage: { ok: true, result: { request_id: 'req-1' } },
      checkVerificationStatus: {
        ok: true,
        result: { request_id: 'req-1', verification_status: { status: 'code_valid' } },
      },
    };
    fetchSpy.mockImplementation(async (url, init) => {
      const method = String(url).split('/').pop() as string;
      calls.push({ method, body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify(replies[method]), { status: 200 });
    });
  });

  afterEach(() => {
    delete process.env.TELEGRAM_GATEWAY_TOKEN;
    fetchSpy.mockReset();
  });

  const send = (p = phone) => request(app).post('/auth/otp/send').send({ phone: p });

  it('checks the number, then sends the code with the id from the check', async () => {
    const res = await send();
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ phone, mock: false });
    expect(calls.map((c) => c.method)).toEqual([
      'checkSendAbility',
      'sendVerificationMessage',
    ]);
    expect(calls[1].body).toMatchObject({
      phone_number: phone,
      request_id: 'req-1',
      code_length: 6,
    });
  });

  it('asks for a number with Telegram when this one has none', async () => {
    replies.checkSendAbility = { ok: false, error: 'PHONE_NUMBER_NOT_OCCUPIED' };
    const res = await send();
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('NO_TELEGRAM');
    expect(calls.map((c) => c.method)).toEqual(['checkSendAbility']);
  });

  it('reports the service as unavailable on any other Gateway error', async () => {
    replies.checkSendAbility = { ok: false, error: 'BALANCE_NOT_ENOUGH' };
    const res = await send();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('OTP_UNAVAILABLE');
  });

  it('makes a phone wait before asking again, so a send is never paid twice', async () => {
    expect((await send()).status).toBe(200);
    const again = await send();
    expect(again.status).toBe(429);
    expect(again.body.code).toBe('OTP_TOO_SOON');
    expect(calls).toHaveLength(2);
  });

  it('gives a token when Telegram says the code is right', async () => {
    await send();
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone, code: '123456' });
    expect(res.status).toBe(200);
    expect(res.body.data.verificationToken).toEqual(expect.any(String));
    expect(calls[calls.length - 1]).toEqual({
      method: 'checkVerificationStatus',
      body: { request_id: 'req-1', code: '123456' },
    });
  });

  it('rejects a wrong code', async () => {
    await send();
    replies.checkVerificationStatus = {
      ok: true,
      result: { request_id: 'req-1', verification_status: { status: 'code_invalid' } },
    };
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone, code: '111111' });
    expect(res.status).toBe(401);
  });

  it('accepts a code only once', async () => {
    await send();
    const body = { phone, code: '123456' };
    expect((await request(app).post('/auth/otp/verify').send(body)).status).toBe(200);
    expect((await request(app).post('/auth/otp/verify').send(body)).status).toBe(401);
  });

  it('does not accept the mock code or a code nobody asked for', async () => {
    const res = await request(app)
      .post('/auth/otp/verify')
      .send({ phone, code: '000000' });
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it('lets a password be reset by a real code even with the mock reset off', async () => {
    process.env.OTP_MOCK_RESET = 'false';
    try {
      const { otpService } = await import('../../services/otpService');
      expect(otpService.canResetPassword()).toBe(true);
    } finally {
      delete process.env.OTP_MOCK_RESET;
    }
  });
});
