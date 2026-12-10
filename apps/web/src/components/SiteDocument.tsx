import type { Locale } from '@/i18n/routes';
import '@/app/globals.css';

/**
 * The `<html>` document. Each language has its own root layout so that the
 * page is served with the right `lang` attribute.
 */
export function SiteDocument({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <html lang={locale} className="h-full">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
