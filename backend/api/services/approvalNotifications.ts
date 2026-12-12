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
      title: 'Akkaunt tasdiqlandi',
      body: 'Endi mijozlar sizga yozila oladi.',
    },
    ru: {
      title: 'Аккаунт одобрен',
      body: 'Теперь клиенты могут к вам записываться.',
    },
  },
  rejected: {
    uz: {
      title: 'Ariza rad etildi',
      body: 'Administrator akkauntni tasdiqlamadi.',
    },
    ru: {
      title: 'Заявка отклонена',
      body: 'Администратор не одобрил аккаунт.',
    },
  },
  suspended: {
    uz: {
      title: 'Akkaunt bloklandi',
      body: "Akkaunt vaqtincha bloklandi. Savollar bo'lsa, qo'llab-quvvatlashga yozing.",
    },
    ru: {
      title: 'Аккаунт заблокирован',
      body: 'Аккаунт временно заблокирован. Если есть вопросы, напишите в поддержку.',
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
