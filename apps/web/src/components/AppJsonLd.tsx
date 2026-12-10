import { APP_NAME, SITE_URLS, SOCIAL_LINKS, STORE_LINKS, SUPPORT_EMAIL } from '@my-barber/config';
import { LANDING, type LandingLocale } from '@/i18n/landing';
import { route } from '@/i18n/routes';

/** Structured data for search engines: the app and who publishes it. No ratings. */
export function AppJsonLd({ locale }: { locale: LandingLocale }) {
  const downloads = [STORE_LINKS.appStore, STORE_LINKS.googlePlay].filter(Boolean);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    name: APP_NAME,
    alternateName: 'my barber',
    description: LANDING[locale].metaDescription,
    url: `${SITE_URLS.marketing}${route('home', locale) === '/' ? '' : route('home', locale)}`,
    inLanguage: ['uz', 'ru'],
    operatingSystem: 'iOS, Android',
    applicationCategory: 'LifestyleApplication',
    ...(downloads.length ? { downloadUrl: downloads } : {}),
    publisher: {
      '@type': 'Organization',
      name: APP_NAME,
      url: SITE_URLS.marketing,
      email: SUPPORT_EMAIL,
      logo: `${SITE_URLS.marketing}/apple-icon.png`,
      sameAs: [SOCIAL_LINKS.instagram],
    },
  };
  return (
    <script
      type="application/ld+json"
      // Static, trusted data; `<` is escaped so the text cannot close the tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
