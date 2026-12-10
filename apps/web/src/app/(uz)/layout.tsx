import type { Metadata } from 'next';
import { SiteDocument } from '@/components/SiteDocument';
import { metadataBase } from '@/lib/metadata';

export const metadata: Metadata = {
  metadataBase,
  title: { default: 'my barber', template: '%s · my barber' },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <SiteDocument locale="uz">{children}</SiteDocument>;
}
