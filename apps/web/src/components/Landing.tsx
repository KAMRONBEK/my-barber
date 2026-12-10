import { SOCIAL_LINKS } from '@my-barber/config';
import { LANDING, type LandingLocale } from '@/i18n/landing';
import { CHROME } from '@/i18n/chrome';
import { StoreButtons } from './StoreButtons';

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.2em] text-stone">
      <span aria-hidden="true" className="h-px w-8 bg-gold" />
      {children}
    </p>
  );
}

export function Landing({ locale }: { locale: LandingLocale }) {
  const t = LANDING[locale];
  const c = CHROME[locale];

  return (
    <>
      <section className="mx-auto flex max-w-6xl flex-col gap-8 px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24">
        <Eyebrow>{t.eyebrow}</Eyebrow>
        <h1 className="text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
          {t.title[0]}
          <br />
          <span className="text-gold">{t.title[1]}</span>
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-stone sm:text-xl">{t.lead}</p>
        <div className="flex flex-col gap-4">
          <StoreButtons soon={t.soon} />
          <p className="text-sm text-stone">
            {t.storeNote}{' '}
            <a
              href={SOCIAL_LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cream underline decoration-gold underline-offset-4"
            >
              {SOCIAL_LINKS.instagramHandle}
            </a>
          </p>
        </div>
        <a
          href="#barbers"
          className="w-fit rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-gold hover:text-gold"
        >
          {c.forBarbers} →
        </a>
      </section>

      <section id="barbers" className="scroll-mt-20 border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-20 sm:px-8">
          <Eyebrow>{t.barbers.eyebrow}</Eyebrow>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.barbers.title}</h2>
          <p className="max-w-xl text-lg leading-relaxed text-stone">{t.barbers.body}</p>
        </div>
      </section>
    </>
  );
}
