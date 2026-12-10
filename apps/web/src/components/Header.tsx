import { CHROME } from '@/i18n/chrome';
import { LOCALE_LABEL, route, type Locale } from '@/i18n/routes';
import { Logo } from './Logo';

const ORDER: Locale[] = ['uz', 'ru', 'en'];

/**
 * Site header. `alternates` lists the current page in other languages, so the
 * language switch keeps the reader on the same page.
 */
export function Header({
  locale,
  alternates,
}: {
  locale: Locale;
  alternates: Partial<Record<Locale, string>>;
}) {
  const t = CHROME[locale];
  const home = route('home', locale);
  const homeBase = home === '/' ? '' : home;
  const langs = ORDER.filter((l) => alternates[l]);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-line bg-ink/85 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <a href={home} aria-label="my barber" className="rounded-md">
          <Logo />
        </a>
        <div className="flex items-center gap-5 text-sm">
          <a
            href={`${homeBase}/#barbers`}
            className="hidden text-stone transition-colors hover:text-cream sm:inline"
          >
            {t.forBarbers}
          </a>
          <a
            href={route('contact', locale)}
            className="hidden text-stone transition-colors hover:text-cream sm:inline"
          >
            {t.contact}
          </a>
          {langs.length > 1 ? (
            <ul
              aria-label={t.language}
              className="flex items-center rounded-full border border-line p-0.5 text-xs font-medium"
            >
              {langs.map((l) => (
                <li key={l}>
                  {l === locale ? (
                    <span
                      aria-current="page"
                      lang={l}
                      className="block rounded-full bg-cream px-3 py-1.5 text-ink"
                    >
                      {LOCALE_LABEL[l]}
                    </span>
                  ) : (
                    <a
                      href={alternates[l]}
                      hrefLang={l}
                      lang={l}
                      className="block rounded-full px-3 py-1.5 text-stone transition-colors hover:text-cream"
                    >
                      {LOCALE_LABEL[l]}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
