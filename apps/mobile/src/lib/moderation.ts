// Complaints and blocking for what other people post: reviews, barber
// profiles and clients. Moderators read the complaints in the admin panel.

import i18n from './i18n';
import { popup } from './popup';
import { blockUser, reportContent, type ReportReason, type ReportTarget } from './api';

const REASONS: ReportReason[] = ['offensive', 'spam', 'other'];

/** Asks why, then sends the complaint. */
export function askToReport(targetType: ReportTarget, targetId: string): void {
  const t = i18n.t.bind(i18n);
  popup.confirm(t('report.title'), t('report.body'), [
    ...REASONS.map((reason) => ({
      text: t(`report.reason.${reason}`),
      onPress: () => {
        reportContent(targetType, targetId, reason)
          .then(() => popup.notice(t('report.sent')))
          .catch(() => popup.error(t('report.failed')));
      },
    })),
    { text: t('common.back'), style: 'cancel' as const },
  ]);
}

/** Asks first, then blocks. `onBlocked` runs once the server has it. */
export function askToBlock(
  kind: 'barber' | 'client',
  userId: string,
  onBlocked?: () => void,
): void {
  const t = i18n.t.bind(i18n);
  popup.confirm(t(`block.${kind}.title`), t(`block.${kind}.body`), [
    { text: t('common.back'), style: 'cancel' },
    {
      text: t('block.confirm'),
      style: 'destructive',
      onPress: () => {
        blockUser(userId)
          .then(() => {
            popup.notice(t('block.done'));
            onBlocked?.();
          })
          .catch(() => popup.error(t('block.failed')));
      },
    },
  ]);
}
