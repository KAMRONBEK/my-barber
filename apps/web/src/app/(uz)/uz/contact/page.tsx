import type { Metadata } from 'next';
import { ContactPage, contactMetadata } from '@/components/ContactPage';

export const metadata: Metadata = contactMetadata('uz');

export default function Page() {
  return <ContactPage locale="uz" />;
}
