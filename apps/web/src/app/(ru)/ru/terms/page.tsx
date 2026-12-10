import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('terms', 'ru');

export default function Page() {
  return <LegalPage doc="terms" locale="ru" />;
}
