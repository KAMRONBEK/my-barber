import type { Metadata } from 'next';
import { AppJsonLd } from '@/components/AppJsonLd';
import { Landing } from '@/components/Landing';
import { PageShell } from '@/components/PageShell';
import { LANDING } from '@/i18n/landing';
import { alternatesOf } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';

export const metadata: Metadata = pageMetadata({
  page: 'home',
  locale: 'ru',
  title: LANDING.ru.metaTitle,
  description: LANDING.ru.metaDescription,
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <PageShell locale="ru" alternates={alternatesOf('home')}>
      <AppJsonLd locale="ru" />
      <Landing locale="ru" />
    </PageShell>
  );
}
