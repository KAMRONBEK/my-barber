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
