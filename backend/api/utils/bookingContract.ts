import {
  BookingContract,
  BookingResponse,
  BookingStatus,
} from '../models/booking';
import { firestoreDateToIso } from './firestoreDates';

export function normalizeBookingStatus(raw?: string): BookingStatus {
  switch (raw) {
    case 'pending_confirmation':
    case 'confirmed':
    case 'declined':
    case 'cancelled':
    case 'rescheduled':
    case 'completed':
    case 'no_show':
      return raw;
    case 'pending':
      return 'pending_confirmation'; // legacy Firestore value pre-migration
    case 'in_progress':
      return 'confirmed'; // legacy Firestore value pre-migration
    default:
      return 'pending_confirmation';
  }
}

export function bookingResponseToContract(o: BookingResponse): BookingContract {
  const status = normalizeBookingStatus(o.status);
  const services = (o.services || []).map(s => ({
    id: String(s.id ?? ''),
    name: s.name,
    price: s.price,
    ...(s.durationMinutes ? { durationMinutes: s.durationMinutes } : {}),
  }));
  const cancellation =
    o.cancellationReason ??
    (status === 'declined' ? (o.declineReason ?? null) : null);

  return {
    id: o.id,
    status,
    timestamp: o.timestamp,
    previous_timestamp: o.previousTimestamp ?? null,
    client_reschedule_count: o.clientRescheduleCount ?? 0,
    cancellation_reason: cancellation,
    barber_id: o.barberId,
    client_id: o.clientId,
    services,
    updated_at: o.updatedAt
      ? firestoreDateToIso(o.updatedAt)
      : new Date().toISOString(),
    client_arrival_response: o.clientArrivalResponse ?? null,
    client_arrival_confirmed_at: o.clientArrivalConfirmedAt ?? null,
    barber_arrival_response: o.barberArrivalResponse ?? null,
    barber_arrival_confirmed_at: o.barberArrivalConfirmedAt ?? null,
  };
}
