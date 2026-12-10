import { APP_NAME, SOCIAL_LINKS, SUPPORT_EMAIL } from '@my-barber/config';
import { CHROME } from '@/i18n/chrome';
import { route, type Locale } from '@/i18n/routes';
import { Mark } from './Logo';

export function Footer({ locale }: { locale: Locale }) {
  const t = CHROME[locale];
  const links = [
    { href: route('privacy', locale), label: t.privacy },
    { href: route('terms', locale), label: t.terms },
    { href: route('deleteAccount', locale), label: t.deleteAccount },
    { href: route('contact', locale), label: t.contact },
  ];

  return (
    <footer className="w-full border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-stone sm:flex-row sm:items-start sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <Mark className="h-7 w-auto" />
          <span>
            © {new Date().getFullYear()} {APP_NAME}
          </span>
        </div>
        <nav className="flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap sm:justify-end">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-cream">
              {l.label}
            </a>
          ))}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="transition-colors hover:text-cream">
            {SUPPORT_EMAIL}
          </a>
          <a
            href={SOCIAL_LINKS.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-cream"
          >
            Instagram {SOCIAL_LINKS.instagramHandle}
          </a>
        </nav>
      </div>
    </footer>
  );
}
