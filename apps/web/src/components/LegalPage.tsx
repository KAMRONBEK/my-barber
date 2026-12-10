import { LEGAL, type Block, type LegalKey } from '@/i18n/legal';
import { alternatesOf, type Locale } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';
import { PageShell } from './PageShell';
import { fill, RichText } from './RichText';

function BlockView({ block, locale }: { block: Block; locale: Locale }) {
  if (typeof block === 'string') {
    return (
      <p>
        <RichText text={block} locale={locale} />
      </p>
    );
  }
  const items = 'ul' in block ? block.ul : block.ol;
  const List = 'ul' in block ? 'ul' : 'ol';
  return (
    <List>
      {items.map((item) => (
        <li key={item}>
          <RichText text={item} locale={locale} />
        </li>
      ))}
    </List>
  );
}

export function legalMetadata(doc: LegalKey, locale: Locale) {
  const d = LEGAL[doc][locale];
  return pageMetadata({ page: doc, locale, title: fill(d.title), description: d.description });
}

/** A legal page (privacy, terms, account deletion) in one language. */
export function LegalPage({ doc, locale }: { doc: LegalKey; locale: Locale }) {
  const d = LEGAL[doc][locale];
  return (
    <PageShell locale={locale} alternates={alternatesOf(doc)}>
      <article className="legal prose prose-lg mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
        <h1 className="tracking-tight">{fill(d.title)}</h1>
        {d.intro.map((b, i) => (
          <BlockView key={`i${i}`} block={b} locale={locale} />
        ))}
        {d.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.blocks.map((b, i) => (
              <BlockView key={i} block={b} locale={locale} />
            ))}
          </section>
        ))}
        {d.updated ? <p className="text-sm text-stone">{d.updated}</p> : null}
      </article>
    </PageShell>
  );
}
