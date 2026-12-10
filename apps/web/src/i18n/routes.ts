export type Locale = 'uz' | 'ru' | 'en';

/** Languages of the landing page; Uzbek comes first and lives at `/`. */
export const SITE_LOCALES = ['uz', 'ru'] as const;

export const LOCALE_LABEL: Record<Locale, string> = { uz: 'UZ', ru: 'RU', en: 'EN' };

/** Open Graph locale codes. */
export const OG_LOCALE: Record<Locale, string> = { uz: 'uz_UZ', ru: 'ru_RU', en: 'en_US' };

export type PageKey = 'home' | 'privacy' | 'terms' | 'deleteAccount' | 'contact';

/**
 * Where each page lives in each language. The English legal pages keep their
 * original URLs because the store listings link to them.
 */
export const ROUTES: Record<PageKey, Partial<Record<Locale, string>>> = {
  home: { uz: '/', ru: '/ru' },
  privacy: { uz: '/uz/privacy', ru: '/ru/privacy', en: '/privacy' },
  terms: { uz: '/uz/terms', ru: '/ru/terms', en: '/terms' },
  deleteAccount: { uz: '/uz/delete-account', ru: '/ru/delete-account', en: '/delete-account' },
  contact: { uz: '/uz/contact', ru: '/ru/contact', en: '/contact' },
};

/** The page in the wanted language, or the closest one that exists. */
export function route(page: PageKey, locale: Locale): string {
  const r = ROUTES[page];
  return r[locale] ?? r.en ?? r.uz ?? '/';
}

/** Languages a page exists in, with its URL in each. */
export function alternatesOf(page: PageKey): Partial<Record<Locale, string>> {
  return ROUTES[page];
}
