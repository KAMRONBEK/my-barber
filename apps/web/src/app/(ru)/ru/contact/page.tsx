import type { Metadata } from 'next';
import { ContactPage, contactMetadata } from '@/components/ContactPage';

export const metadata: Metadata = contactMetadata('ru');

export default function Page() {
  return <ContactPage locale="ru" />;
}
