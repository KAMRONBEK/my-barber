import type { Metadata } from 'next';
import { APP_NAME, SITE_URLS } from '@my-barber/config';
import { alternatesOf, OG_LOCALE, type Locale, type PageKey } from '@/i18n/routes';

export const metadataBase = new URL(SITE_URLS.marketing);

/** Social preview image in the page's language (English pages use Uzbek). */
function ogImage(locale: Locale) {
  return { url: `/og/${locale === 'ru' ? 'ru' : 'uz'}.png`, width: 1200, height: 630, alt: APP_NAME };
}

/**
 * Metadata for one page: title, description, canonical URL, the same page in
 * other languages (hreflang) and the social preview.
 */
export function pageMetadata({
  page,
  locale,
  title,
  description,
  absoluteTitle = false,
}: {
  page: PageKey;
  locale: Locale;
  title: string;
  description: string;
  absoluteTitle?: boolean;
}): Metadata {
  const alternates = alternatesOf(page);
  const url = alternates[locale] ?? '/';
  const languages: Record<string, string> = {};
  for (const [l, href] of Object.entries(alternates)) languages[l] = href;
  const fallback = alternates.en ?? alternates.uz;
  if (fallback) languages['x-default'] = fallback;

  return {
    metadataBase,
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages },
    openGraph: {
      type: 'website',
      siteName: 'my barber',
      title: absoluteTitle ? title : `${title} · my barber`,
      description,
      url,
      locale: OG_LOCALE[locale],
      images: [ogImage(locale)],
    },
    twitter: { card: 'summary_large_image', images: [ogImage(locale).url] },
  };
}
