import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('privacy', 'ru');

export default function Page() {
  return <LegalPage doc="privacy" locale="ru" />;
}
