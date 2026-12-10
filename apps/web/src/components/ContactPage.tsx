import { SOCIAL_LINKS, SUPPORT_EMAIL } from '@my-barber/config';
import { alternatesOf, type Locale } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';
import { PageShell } from './PageShell';
import { RichText } from './RichText';

const TEXT: Record<
  Locale,
  { title: string; description: string; intro: string; email: string; instagram: string; reply: string; deletion: string }
> = {
  uz: {
    title: 'Aloqa',
    description: "my barber jamoasi bilan bog'lanish.",
    intro: "Ilova, akkauntingiz yoki yozuv haqida savollaringiz bormi? Bizga yozing.",
    email: 'Elektron pochta',
    instagram: 'Instagram',
    reply: "Instagram'da Direct orqali ham yozishingiz mumkin.",
    deletion: "Akkauntni o'chirish bo'yicha ko'rsatma — [bu sahifada](@deleteAccount).",
  },
  ru: {
    title: 'Контакты',
    description: 'Как связаться с командой my barber.',
    intro: 'Вопросы о приложении, аккаунте или записи? Напишите нам.',
    email: 'Электронная почта',
    instagram: 'Instagram',
    reply: 'Можно написать и в Direct в Instagram.',
    deletion: 'Как удалить аккаунт — [на этой странице](@deleteAccount).',
  },
  en: {
    title: 'Contact',
    description: 'How to reach the my barber team.',
    intro: 'Questions about the app, your account or a booking? Write to us.',
    email: 'Email',
    instagram: 'Instagram',
    reply: 'You can also send us a Direct message on Instagram.',
    deletion: 'To delete your account, see [how to delete your account](@deleteAccount).',
  },
};

export function contactMetadata(locale: Locale) {
  const t = TEXT[locale];
  return pageMetadata({ page: 'contact', locale, title: t.title, description: t.description });
}

export function ContactPage({ locale }: { locale: Locale }) {
  const t = TEXT[locale];
  const cards = [
    { label: t.email, value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}`, external: false },
    {
      label: t.instagram,
      value: SOCIAL_LINKS.instagramHandle,
      href: SOCIAL_LINKS.instagram,
      external: true,
    },
  ];
  return (
    <PageShell locale={locale} alternates={alternatesOf('contact')}>
      <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.title}</h1>
        <p className="mt-5 text-lg text-stone">{t.intro}</p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.label}>
              <a
                href={c.href}
                {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex flex-col gap-1 rounded-2xl border border-line bg-panel p-6 transition-colors hover:border-gold"
              >
                <span className="text-xs uppercase tracking-[0.16em] text-stone">{c.label}</span>
                <span className="text-lg font-medium">{c.value}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-stone">{t.reply}</p>
        <p className="legal mt-3 text-stone [&_a]:text-cream [&_a]:underline">
          <RichText text={t.deletion} locale={locale} />
        </p>
      </article>
    </PageShell>
  );
}
