import { AxiosError } from 'axios';
import { loadErrorKey } from '../lib/loadError';

describe('loadErrorKey', () => {
  it('blames the connection when no answer came back', () => {
    expect(loadErrorKey(new AxiosError('Network Error'))).toBe('common.networkError');
  });

  it('does not blame the connection when the server answered', () => {
    const error = new AxiosError('boom', '500', undefined, undefined, {
      status: 500,
      data: {},
    } as never);
    expect(loadErrorKey(error)).toBe('common.loadFailed');
  });

  it('falls back for anything else', () => {
    expect(loadErrorKey(new Error('x'))).toBe('common.loadFailed');
    expect(loadErrorKey(undefined)).toBe('common.loadFailed');
  });
});
