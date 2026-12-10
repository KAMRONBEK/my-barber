import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { alternatesOf } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';
import { APP_NAME, SUPPORT_EMAIL } from '@my-barber/config';

export const metadata: Metadata = pageMetadata({
  page: 'terms',
  locale: 'en',
  title: 'Terms of Service',
  description: 'The rules for using my barber as a client or a barber.',
});

export default function TermsPage() {
  return (
    <PageShell locale="en" alternates={alternatesOf('terms')}>
    <article className="mx-auto max-w-3xl px-6 py-16 prose prose-zinc dark:prose-invert">
      <h1>Terms of Service</h1>
      <p>
        These terms govern your use of {APP_NAME}. By creating an account or using the app you
        agree to them.
      </p>

      <h2>The service</h2>
      <p>
        {APP_NAME} lets clients find barbers and book appointments. We provide the platform; the
        haircut or other service is provided by the barber, who is responsible for it, its price
        and the premises. We are not a party to that service.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or older and give accurate information.</li>
        <li>Keep your password secret; you are responsible for what happens under your account.</li>
        <li>You can delete your account at any time: Profile → Delete account.</li>
      </ul>

      <h2>Bookings</h2>
      <ul>
        <li>A booking is an agreement between the client and the barber for a time slot.</li>
        <li>
          Please cancel in the app if you cannot come, so the slot can go to someone else. Repeated
          no-shows may lead us to limit an account.
        </li>
        <li>Payment is made to the barber directly; the app does not process payments.</li>
      </ul>

      <h2>Barbers</h2>
      <p>
        Barber profiles, photos, services and prices must be truthful and belong to you. We may
        hide or remove a profile that is misleading or breaks these terms.
      </p>

      <h2>Reviews and content</h2>
      <p>
        Reviews must be honest and about a real visit. Do not post offensive, illegal or
        misleading content or content that is not yours. You can report or block another user in
        the app; we may remove content and suspend accounts that break these rules.
      </p>

      <h2>Availability and liability</h2>
      <p>
        We work to keep the app running but do not promise it will always be available or error
        free. To the extent the law allows, we are not liable for the barber’s service or for
        losses that result from using the app.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date below shows the latest version. Questions:{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. See also our{' '}
        <a href="/privacy">Privacy Policy</a>.
      </p>
      <p className="text-sm text-zinc-500">Last updated: 30 November 2026.</p>
    </article>
    </PageShell>
  );
}
