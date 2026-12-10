export const APP_NAME = 'My Barber Shop';
export const APP_SLUG = 'my-barber';
export const DEFAULT_TIMEZONE = 'Asia/Tashkent';
export const DEFAULT_CURRENCY = 'UZS';
export const DEFAULT_LOCALE = 'en';
export const SUPPORT_EMAIL = 'support@my-barber.uz';

export const SITE_URLS = {
  marketing: 'https://my-barber.uz',
  admin: 'https://admin.my-barber.uz',
  api: 'https://api.my-barber.uz',
  apiStaging: 'https://staging-api.my-barber.uz',
} as const;

/** Public links of the brand. */
export const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/mybarber.uz/',
  instagramHandle: '@mybarber.uz',
} as const;

/**
 * Public store pages of the mobile app. Leave a value empty until the app is
 * live in that store: the website then shows the store button as "coming soon".
 */
export const STORE_LINKS: { appStore: string; googlePlay: string } = {
  appStore: '',
  googlePlay: '',
};

export const BOOKING_GRID_STEP_MINUTES = 15;

/** A client may move a booking only while at least this many hours are left before it starts. */
export const CLIENT_RESCHEDULE_CUTOFF_HOURS = 3;

/** How many times a client may move one booking. The barber's own moves do not count. */
export const CLIENT_RESCHEDULE_LIMIT = 1;

/**
 * Default API base URL for mobile clients (resolved at build time).
 * Override at runtime with `EXPO_PUBLIC_API_BASE_URL` in `apps/mobile`.
 *  - dev: create `.env.local` with `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000`
 *  - staging: set `EXPO_PUBLIC_API_BASE_URL=https://staging-api.my-barber.uz`
 *  - prod: falls back to `SITE_URLS.api`
 */
export const DEFAULT_MOBILE_API_BASE_URL = SITE_URLS.api;
