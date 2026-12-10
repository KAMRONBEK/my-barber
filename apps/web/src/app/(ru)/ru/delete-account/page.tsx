import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('deleteAccount', 'ru');

export default function Page() {
  return <LegalPage doc="deleteAccount" locale="ru" />;
}
