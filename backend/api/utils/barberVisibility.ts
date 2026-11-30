import { config } from '../config/config';
import { BarberApprovalStatus, BarberResponse } from '../models/barber';

/**
 * The status the app acts on. Accounts created before moderation existed have
 * none and are approved. With auto-approval on, an account still waiting for
 * review is approved too; the stored value stays `pending` for a later review.
 */
export function effectiveApprovalStatus(barber: {
  approvalStatus?: BarberApprovalStatus;
}): BarberApprovalStatus {
  const status = barber.approvalStatus ?? 'approved';
  return status === 'pending' && config.barberAutoApprove ? 'approved' : status;
}

/** Moderation state as the barber's own app receives it. */
export function toBarberApproval(barber: {
  approvalStatus?: BarberApprovalStatus;
  approvalMessage?: string;
}) {
  const status = effectiveApprovalStatus(barber);
  return {
    approval_status: status,
    // A "waiting for review" note must not accompany an approved status.
    approval_message:
      status === 'approved' && barber.approvalStatus === 'pending'
        ? null
        : (barber.approvalMessage ?? null),
  };
}

export function isPublicBarber(barber: {
  approvalStatus?: BarberApprovalStatus;
}): boolean {
  return effectiveApprovalStatus(barber) === 'approved';
}

/** Strip what a client has no reason to see: login, birth date, moderation note. */
export function toPublicBarber(barber: BarberResponse): BarberResponse {
  const publicFields: BarberResponse = {
    ...barber,
    approvalStatus: effectiveApprovalStatus(barber),
  };
  delete publicFields.username;
  delete publicFields.birthDate;
  delete publicFields.approvalMessage;
  return publicFields;
}
