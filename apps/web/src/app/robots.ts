import type { MetadataRoute } from 'next';
import { SITE_URLS } from '@my-barber/config';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URLS.marketing}/sitemap.xml`,
  };
}
