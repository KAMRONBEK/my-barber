import type { Metadata } from 'next';
import Link from 'next/link';
import { Mark } from '@/components/Logo';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sahifa topilmadi · Страница не найдена',
};

/** One 404 page for every language, since each language has its own root layout. */
export default function GlobalNotFound() {
  return (
    <html lang="uz" className="h-full">
      <body className="flex min-h-full flex-col items-center justify-center gap-6 px-6 text-center">
        <Mark className="h-16 w-auto" />
        <h1 className="text-3xl font-bold tracking-tight">404</h1>
        <p className="text-stone">
          Sahifa topilmadi.
          <br />
          <span lang="ru">Страница не найдена.</span>
        </p>
        <div className="flex gap-3 text-sm font-medium">
          <Link href="/" className="rounded-full bg-cream px-5 py-2.5 text-ink">
            Bosh sahifa
          </Link>
          <Link
            href="/ru"
            lang="ru"
            className="rounded-full border border-line px-5 py-2.5 hover:border-gold"
          >
            На главную
          </Link>
        </div>
      </body>
    </html>
  );
}
