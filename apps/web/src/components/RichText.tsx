import { APP_NAME, SUPPORT_EMAIL } from '@my-barber/config';
import { route, type Locale, type PageKey } from '@/i18n/routes';

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\{email\}|\{emailDelete\})/g;

/** Fills `{app}` in a plain string. */
export function fill(text: string): string {
  return text.replaceAll('{app}', APP_NAME);
}

/**
 * Renders the small inline markup used by the legal texts: `**bold**`,
 * `[text](@page)` / `[text](url)`, `{email}` and `{emailDelete}`.
 */
export function RichText({ text, locale }: { text: string; locale: Locale }) {
  const parts = fill(text).split(TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (part === '{email}' || part === '{emailDelete}') {
          const subject = part === '{emailDelete}' ? '?subject=Delete%20my%20account' : '';
          return (
            <a key={i} href={`mailto:${SUPPORT_EMAIL}${subject}`}>
              {SUPPORT_EMAIL}
            </a>
          );
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (link) {
          const target = link[2];
          const href = target.startsWith('@') ? route(target.slice(1) as PageKey, locale) : target;
          return (
            <a key={i} href={href}>
              {link[1]}
            </a>
          );
        }
        return part;
      })}
    </>
  );
}
