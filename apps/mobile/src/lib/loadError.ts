// What to tell someone whose screen could not load: no connection is a
// different problem from a server that answered badly, and the fix differs.

import { isAxiosError } from 'axios';

export function loadErrorKey(error: unknown): string {
  if (isAxiosError(error) && !error.response) return 'common.networkError';
  return 'common.loadFailed';
}
