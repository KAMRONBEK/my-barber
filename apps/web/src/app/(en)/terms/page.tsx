import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('terms', 'en');

export default function Page() {
  return <LegalPage doc="terms" locale="en" />;
}
