import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { alternatesOf } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';
import { APP_NAME, SUPPORT_EMAIL } from '@my-barber/config';

export const metadata: Metadata = pageMetadata({
  page: 'privacy',
  locale: 'en',
  title: 'Privacy Policy',
  description: 'What personal data my barber collects, why, and how to remove it.',
});

export default function PrivacyPage() {
  return (
    <PageShell locale="en" alternates={alternatesOf('privacy')}>
    <article className="mx-auto max-w-3xl px-6 py-16 prose prose-zinc dark:prose-invert">
      <h1>Privacy Policy</h1>
      <p>
        {APP_NAME} connects clients with barbers in Uzbekistan. This policy explains what we
        collect, why, and how you can remove it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Clients:</strong> first and last name, phone number (also your login), a password
          (stored only as a hash), an optional profile photo, your bookings, saved barbers and the
          reviews you write.
        </li>
        <li>
          <strong>Barbers:</strong> the above plus date of birth, salon location on the map,
          working hours, services with prices and portfolio photos. Barber profiles are shown to
          clients.
        </li>
        <li>
          <strong>Device data:</strong> a push-notification token and your app language, so we can
          send booking notifications in your language.
        </li>
        <li>
          <strong>Location:</strong> if you allow it, your position is used on your phone to show
          nearby barbers and is not sent to our servers or stored.
        </li>
      </ul>
      <p>We do not use advertising or analytics tools and we do not sell personal data.</p>

      <h2>Why we use it</h2>
      <p>
        To create your account, make and manage bookings, show barber profiles and reviews, send
        notifications about your bookings, and keep the service safe (reports and blocks).
      </p>

      <h2>Who sees it</h2>
      <ul>
        <li>
          Barbers see the name of clients who book with them; clients see barber profiles, photos
          and reviews.
        </li>
        <li>
          Service providers that run the app for us: Google Firebase (database), cloud storage for
          photos, Vercel (hosting) and Expo (push notifications). They process data only on our
          behalf.
        </li>
      </ul>

      <h2>Security</h2>
      <p>
        Data travels over HTTPS. Passwords are hashed and cannot be read by us. Access to the
        database is restricted to the service.
      </p>

      <h2>Your choices and deleting your data</h2>
      <p>
        You can edit your profile in the app and delete your account at any time: Profile → Delete
        account. See <a href="/delete-account">how to delete your account</a> for what is removed
        and the short list of what is kept (finished bookings without a name, abuse reports and
        short-lived logs).
      </p>

      <h2>Children</h2>
      <p>The app is for people aged 18 and over.</p>

      <h2>Contact</h2>
      <p>
        Questions or requests: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
      <p className="text-sm text-zinc-500">Last updated: 30 November 2026.</p>
    </article>
    </PageShell>
  );
}
