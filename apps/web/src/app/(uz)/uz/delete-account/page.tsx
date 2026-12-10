import type { Metadata } from 'next';
import { LegalPage, legalMetadata } from '@/components/LegalPage';

export const metadata: Metadata = legalMetadata('deleteAccount', 'uz');

export default function Page() {
  return <LegalPage doc="deleteAccount" locale="uz" />;
}
