import type { Metadata } from 'next';
import { AppJsonLd } from '@/components/AppJsonLd';
import { Landing } from '@/components/Landing';
import { PageShell } from '@/components/PageShell';
import { LANDING } from '@/i18n/landing';
import { alternatesOf } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';

export const metadata: Metadata = pageMetadata({
  page: 'home',
  locale: 'uz',
  title: LANDING.uz.metaTitle,
  description: LANDING.uz.metaDescription,
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <PageShell locale="uz" alternates={alternatesOf('home')}>
      <AppJsonLd locale="uz" />
      <Landing locale="uz" />
    </PageShell>
  );
}
