import { STORE_LINKS } from '@my-barber/config';

const STORES = [
  { key: 'appStore', name: 'App Store', platform: 'iPhone' },
  { key: 'googlePlay', name: 'Google Play', platform: 'Android' },
] as const;

/**
 * Store buttons. A store without a link in `STORE_LINKS` is shown as a muted
 * "coming soon" button that goes nowhere; once the link is filled in, the
 * button opens the store page.
 */
export function StoreButtons({ soon }: { soon: string }) {
  return (
    <ul className="flex flex-wrap gap-3">
      {STORES.map((s) => {
        const href = STORE_LINKS[s.key];
        const body = (
          <>
            <span className="text-[11px] uppercase tracking-[0.14em] opacity-70">
              {href ? s.platform : `${s.platform} · ${soon}`}
            </span>
            <span className="text-base font-semibold leading-tight">{s.name}</span>
          </>
        );
        return (
          <li key={s.key}>
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-44 flex-col rounded-2xl bg-cream px-5 py-2.5 text-ink transition-colors hover:bg-white"
              >
                {body}
              </a>
            ) : (
              <span
                aria-disabled="true"
                className="flex min-w-44 cursor-default flex-col rounded-2xl border border-line bg-panel px-5 py-2.5 text-cream/80"
              >
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
