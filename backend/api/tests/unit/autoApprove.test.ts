/* eslint-env jest */
import { parseBarberAutoApprove } from '../../utils/autoApprove';

describe('BARBER_AUTO_APPROVE', () => {
  it('is on unless it is set to false', () => {
    expect(parseBarberAutoApprove(undefined)).toBe(true);
    expect(parseBarberAutoApprove('')).toBe(true);
    expect(parseBarberAutoApprove('true')).toBe(true);
    expect(parseBarberAutoApprove('false')).toBe(false);
    expect(parseBarberAutoApprove(' FALSE ')).toBe(false);
  });
});
