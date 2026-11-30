// Public addresses used by the app.

export const WEBSITE_URL = 'https://my-barber.uz/';
export const PRIVACY_URL = 'https://my-barber.uz/privacy';
export const TERMS_URL = 'https://my-barber.uz/terms';
export const SUPPORT_EMAIL = 'support@my-barber.uz';

export function supportMailto(subject: string): string {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
