import type { Metadata } from 'next';
import { ContactPage, contactMetadata } from '@/components/ContactPage';

export const metadata: Metadata = contactMetadata('en');

export default function Page() {
  return <ContactPage locale="en" />;
}
