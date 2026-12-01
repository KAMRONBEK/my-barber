import { formatAddress } from '../lib/formatAddress';

describe('formatAddress', () => {
  it('shows a repeated city and region once', () => {
    expect(
      formatAddress({ street: 'Amira Temura Passage', streetNumber: '1', city: 'Tashkent', region: 'Tashkent' }),
    ).toBe('Amira Temura Passage 1, Tashkent');
  });

  it('ignores the case when comparing parts', () => {
    expect(formatAddress({ city: 'Tashkent', region: 'TASHKENT' })).toBe('Tashkent');
  });

  it('keeps different parts in order and skips empty ones', () => {
    expect(
      formatAddress({ street: 'Navoi', streetNumber: '21', district: '  ', city: 'Tashkent', region: 'Tashkent Region' }),
    ).toBe('Navoi 21, Tashkent, Tashkent Region');
  });

  it('is empty when nothing is known', () => {
    expect(formatAddress({})).toBe('');
  });
});
