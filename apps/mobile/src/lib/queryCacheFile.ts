// The cache file, in the app's cache folder (the system may clear it; that only
// costs one slower start).

import { File, Paths } from 'expo-file-system';
import type { CacheStore } from './queryPersist';

const NAME = 'query-cache.json';

export const fileCacheStore: CacheStore = {
  async read() {
    const file = new File(Paths.cache, NAME);
    return file.exists ? file.text() : null;
  },
  async write(text) {
    const file = new File(Paths.cache, NAME);
    if (!file.exists) file.create();
    file.write(text);
  },
};
