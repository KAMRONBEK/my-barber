import type { MetadataRoute } from 'next';
import { SITE_URLS } from '@my-barber/config';
import { ROUTES, type PageKey } from '@/i18n/routes';

export const dynamic = 'force-static';

const abs = (path: string) => `${SITE_URLS.marketing}${path === '/' ? '' : path}`;

/** Every page in every language, each entry listing its translations. */
export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const page of Object.keys(ROUTES) as PageKey[]) {
    const versions = ROUTES[page];
    const languages: Record<string, string> = {};
    for (const [l, path] of Object.entries(versions)) languages[l] = abs(path);
    for (const path of Object.values(versions)) {
      entries.push({
        url: abs(path),
        changeFrequency: page === 'home' ? 'weekly' : 'yearly',
        priority: page === 'home' ? 1 : 0.3,
        alternates: { languages },
      });
    }
  }
  return entries;
}
