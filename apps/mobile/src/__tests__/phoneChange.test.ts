import { usePhoneChangeStore } from '../lib/phoneChange';

describe('phone change hand-off', () => {
  beforeEach(() => usePhoneChangeStore.getState().clear());

  it('keeps the proof for the number it was typed for', () => {
    usePhoneChangeStore.getState().setVerified({ phone: '+998901112233', token: 't' });
    expect(usePhoneChangeStore.getState().verified).toEqual({ phone: '+998901112233', token: 't' });
  });

  it('forgets it when cleared', () => {
    usePhoneChangeStore.getState().setVerified({ phone: '+998901112233', token: 't' });
    usePhoneChangeStore.getState().clear();
    expect(usePhoneChangeStore.getState().verified).toBeNull();
  });
});
