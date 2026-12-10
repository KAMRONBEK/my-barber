import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { alternatesOf } from '@/i18n/routes';
import { pageMetadata } from '@/lib/metadata';
import { APP_NAME, SUPPORT_EMAIL } from '@my-barber/config';

export const metadata: Metadata = pageMetadata({
  page: 'deleteAccount',
  locale: 'en',
  title: 'Delete your account',
  description: 'How to delete your my barber account and what is removed.',
});

export default function DeleteAccountPage() {
  return (
    <PageShell locale="en" alternates={alternatesOf('deleteAccount')}>
    <article className="mx-auto max-w-3xl px-6 py-16 prose prose-zinc dark:prose-invert">
      <h1>Delete your {APP_NAME} account</h1>
      <p>
        You can delete your account, as a client or as a barber, and the personal data attached to
        it. Deleting is permanent and cannot be undone.
      </p>

      <h2>In the app (fastest)</h2>
      <ol>
        <li>Open the app and sign in.</li>
        <li>Go to the Profile tab.</li>
        <li>Tap “Delete account”, enter your password and confirm.</li>
      </ol>

      <h2>If you cannot use the app</h2>
      <p>
        Email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`}>{SUPPORT_EMAIL}</a> from
        a message that includes your phone number or username and says you want the account
        deleted. We may ask a question only you can answer before we delete anything. We delete the
        account within 30 days.
      </p>

      <h2>What is deleted</h2>
      <ul>
        <li>Your profile: name, phone number, username, password and profile photo.</li>
        <li>For barbers: portfolio photos, services, working hours and the salon location.</li>
        <li>Saved barbers, notifications, blocks, and reviews you wrote (or, for a barber, received).</li>
        <li>Your upcoming bookings are cancelled and the other side is notified.</li>
      </ul>

      <h2>What we keep</h2>
      <ul>
        <li>
          Finished bookings stay in the other person’s history and earnings, with no name attached.
        </li>
        <li>Reports about abuse that moderators may still need.</li>
        <li>Short-lived server logs, which are removed automatically within 30 days.</li>
      </ul>
    </article>
    </PageShell>
  );
}
