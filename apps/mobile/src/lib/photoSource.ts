/**
 * Photo links are signed and change on every fetch while the picture stays the
 * same (each upload gets its own file name). Caching a signed link by its path
 * shows the saved picture instead of downloading it again.
 */
export function photoSource(uri: string): { uri: string; cacheKey?: string } {
  const [path, query] = uri.split('?');
  return query && /(^|&)X-(Amz|Goog)-Signature=/i.test(query) ? { uri, cacheKey: path } : { uri };
}
