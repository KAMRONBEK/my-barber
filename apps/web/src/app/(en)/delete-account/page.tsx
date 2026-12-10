import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('deleteAccount', 'en');

export default function Page() {
  return <LegalPage doc="deleteAccount" locale="en" />;
}
