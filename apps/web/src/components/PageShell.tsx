import type { Locale } from '@/i18n/routes';
import { Footer } from './Footer';
import { Header } from './Header';

/** Header, page body and footer, in the page's language. */
export function PageShell({
  locale,
  alternates,
  children,
}: {
  locale: Locale;
  alternates: Partial<Record<Locale, string>>;
  children: React.ReactNode;
}) {
  return (
    <>
      <Header locale={locale} alternates={alternates} />
      <main className="flex-1">{children}</main>
      <Footer locale={locale} />
    </>
  );
}
