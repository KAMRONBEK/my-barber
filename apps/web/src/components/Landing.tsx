import { SOCIAL_LINKS, STORE_LINKS, SUPPORT_EMAIL } from '@my-barber/config';
import { CHROME } from '@/i18n/chrome';
import { LANDING, type LandingLocale } from '@/i18n/landing';
import { route } from '@/i18n/routes';
import { Phone, SampleTag } from './Phone';
import { RichText } from './RichText';
import { StoreButtons } from './StoreButtons';

const storesPending = !STORE_LINKS.appStore || !STORE_LINKS.googlePlay;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.2em] text-stone">
      <span aria-hidden="true" className="h-px w-8 bg-gold" />
      {children}
    </p>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="flex flex-col gap-4">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">{title}</h2>
    </div>
  );
}

function InstagramLink() {
  return (
    <a
      href={SOCIAL_LINKS.instagram}
      target="_blank"
      rel="noopener noreferrer"
      className="text-cream underline decoration-gold underline-offset-4"
    >
      {SOCIAL_LINKS.instagramHandle}
    </a>
  );
}

export function Landing({ locale }: { locale: LandingLocale }) {
  const t = LANDING[locale];
  const c = CHROME[locale];
  const shot = (name: string) => `/shots/${locale}/${name}.webp`;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:pb-28">
          <div className="flex flex-col gap-8">
            <Eyebrow>{t.eyebrow}</Eyebrow>
            <h1 className="text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
              {t.title[0]}
              <br />
              <span className="text-gold">{t.title[1]}</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-stone sm:text-xl">{t.lead}</p>
            <div className="flex flex-col gap-4">
              <StoreButtons soon={t.soon} />
              {storesPending ? (
                <p className="text-sm text-stone">
                  {t.storeNote} <InstagramLink />
                </p>
              ) : null}
            </div>
            <a
              href="#barbers"
              className="w-fit rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-gold hover:text-gold"
            >
              {c.forBarbers} →
            </a>
          </div>

          <figure className="mx-auto flex w-full max-w-md flex-col items-center gap-6">
            <div className="relative flex w-full justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-x-6 top-10 bottom-10 rounded-full bg-gold/10 blur-3xl"
              />
              <Phone
                src={shot('06-barbers')}
                alt=""
                className="absolute left-0 top-10 hidden w-[46%] -rotate-6 opacity-70 sm:block"
              />
              <Phone
                src={shot('07-profile')}
                alt={t.steps.items[0].title}
                priority
                className="relative w-[62%] sm:ml-[30%] sm:w-[54%] sm:rotate-3"
              />
            </div>
            <figcaption className="text-center">
              <SampleTag>{t.sampleNote}</SampleTag>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-12 px-5 py-20 sm:px-8 sm:py-28">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionTitle eyebrow={t.steps.eyebrow} title={t.steps.title} />
            <SampleTag>{t.sampleNote}</SampleTag>
          </div>
          <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
            {t.steps.items.map((s, i) => (
              <li key={s.shot} className="flex flex-col gap-6">
                <Phone src={shot(s.shot)} alt={s.title} className="mx-auto w-[58%] max-w-56 md:w-[78%] md:max-w-64" />
                <div className="flex gap-4">
                  <span className="text-3xl font-bold text-gold tabular-nums">0{i + 1}</span>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-xl font-semibold">{s.title}</h3>
                    <p className="text-stone">{s.body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Map */}
      <section className="border-t border-line bg-panel/60">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <SectionTitle eyebrow={t.map.eyebrow} title={t.map.title} />
            <p className="max-w-lg text-lg leading-relaxed text-stone">{t.map.body}</p>
          </div>
          <figure className="flex flex-col items-center gap-6">
            <div className="flex w-full max-w-md justify-center gap-4">
              <Phone src={shot('08-map')} alt={t.map.title} className="w-1/2 -rotate-3" />
              <Phone src={shot('09-address')} alt="" className="mt-10 w-1/2 rotate-3" />
            </div>
            <figcaption>
              <SampleTag>{t.sample}</SampleTag>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* For barbers */}
      <section id="barbers" className="scroll-mt-20 border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-12 px-5 py-20 sm:px-8 sm:py-28">
          <div className="flex max-w-2xl flex-col gap-6">
            <SectionTitle eyebrow={t.barbers.eyebrow} title={t.barbers.title} />
            <p className="text-lg leading-relaxed text-stone">{t.barbers.body}</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.barbers.items.map((b) => (
              <li key={b.title} className="flex flex-col gap-2 rounded-2xl border border-line bg-panel p-6">
                <h3 className="flex items-center gap-2.5 text-lg font-semibold">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />
                  {b.title}
                </h3>
                <p className="text-stone">{b.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Reviews */}
      <section className="border-t border-line bg-panel/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
          <SectionTitle eyebrow={t.reviews.eyebrow} title={t.reviews.title} />
          <ul className="flex flex-col gap-5">
            {t.reviews.items.map((r) => (
              <li key={r} className="flex gap-4 border-l-2 border-gold pl-5 text-lg leading-relaxed">
                {r}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_1.4fr]">
          <SectionTitle eyebrow={t.faq.eyebrow} title={t.faq.title} />
          <div className="flex flex-col divide-y divide-line border-y border-line">
            {t.faq.items.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span
                    aria-hidden="true"
                    className="text-2xl leading-none text-gold transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-stone [&_a]:text-cream [&_a]:underline [&_a]:decoration-gold [&_a]:underline-offset-4">
                  <RichText text={f.a} locale={locale} />
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">{t.cta.title}</h2>
          <StoreButtons soon={t.soon} />
          <div className="flex flex-col gap-2 text-stone">
            <span className="text-xs uppercase tracking-[0.2em]">{t.cta.contacts}</span>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-lg text-cream hover:text-gold">
              {SUPPORT_EMAIL}
            </a>
            <a
              href={SOCIAL_LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="text-lg text-cream hover:text-gold"
            >
              Instagram {SOCIAL_LINKS.instagramHandle}
            </a>
            <a href={route('contact', locale)} className="text-sm underline underline-offset-4">
              {c.contact} →
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
