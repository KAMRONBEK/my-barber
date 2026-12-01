/* eslint-env jest */
import request from 'supertest';
import { createApp } from '../../appFactory';
import { signBarberToken, signClientToken } from '../support/authHelpers';

const app = createApp();

// A token can outlive its account (deleted, or the data was reset). The app
// uses a 404 here to sign the user out instead of showing empty screens.
describe('a session whose account is gone', () => {
  it('gets 404 when a client syncs the language', async () => {
    const res = await request(app)
      .put('/client/locale')
      .set('Authorization', `Bearer ${signClientToken('gone-client', 'c')}`)
      .send({ locale: 'ru' });
    expect(res.status).toBe(404);
  });

  it('gets 404 when a barber syncs the language', async () => {
    const res = await request(app)
      .put('/barber/locale')
      .set('Authorization', `Bearer ${signBarberToken('gone-barber', 'b')}`)
      .send({ locale: 'ru' });
    expect(res.status).toBe(404);
  });
});
