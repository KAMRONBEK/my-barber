import {
  NotificationLocale,
  resolveNotificationLocale,
} from './bookingLifecycleNotifications';

/**
 * Copy for the push and inbox row a barber gets when an admin decides on the
 * account. Localized by the barber's own `locale`, like the booking messages.
 */

export type ApprovalDecision = 'approved' | 'rejected' | 'suspended';

interface Copy {
  title: string;
  body: string;
}

const COPY: Record<ApprovalDecision, Record<NotificationLocale, Copy>> = {
  approved: {
    uz: {
      title: 'Hisobingiz tasdiqlandi',
      body: "Endi ilovadan to'liq foydalanishingiz mumkin.",
    },
    ru: {
      title: 'Аккаунт одобрен',
      body: 'Теперь вам доступны все возможности приложения.',
    },
  },
  rejected: {
    uz: { title: 'Ariza rad etildi', body: 'Arizangiz rad etildi.' },
    ru: { title: 'Заявка отклонена', body: 'Ваша заявка отклонена.' },
  },
  suspended: {
    uz: {
      title: 'Hisob bloklandi',
      body: 'Hisobingiz vaqtincha bloklandi.',
    },
    ru: {
      title: 'Аккаунт заблокирован',
      body: 'Ваш аккаунт заблокирован.',
    },
  },
};

/** A push body past this length is cut off by the phone anyway. */
const MAX_NOTE_LENGTH = 160;

export function getApprovalDecisionCopy(
  decision: ApprovalDecision,
  locale: string | null | undefined,
  note?: string | null
): Copy {
  const base = COPY[decision][resolveNotificationLocale(locale)];
  const extra = note?.trim().slice(0, MAX_NOTE_LENGTH);
  return extra ? { title: base.title, body: `${base.body} ${extra}` } : base;
}
