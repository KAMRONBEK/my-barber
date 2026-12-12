import { BarberService } from './barber';
import { ClientResponse } from './client';

/** Stored and API booking lifecycle */
export type BookingStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'rescheduled'
  | 'completed'
  | 'no_show';

export type CancellationParty = 'client' | 'barber';

/**
 * What a row in `bookings` is. A missing value means a client's booking.
 * - `walk_in`: the barber wrote down a client who has no account.
 * - `time_block`: the barber's own time (lunch, a break) that clients cannot book.
 */
export type BookingKind = 'booking' | 'walk_in' | 'time_block';

export type BlockRepeat = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface Booking {
  id: string;
  barberId: string;
  clientId: string;
  client?: ClientResponse;
  services?: BarberService[];
  timestamp: string;
  status?: BookingStatus;
  declineReason?: string | null;
  cancellationReason?: string | null;
  previousTimestamp?: string | null;
  /** How many times the client has moved this booking. */
  clientRescheduleCount?: number;
  /**
   * Set while a client's new time waits for the barber: the status the booking
   * had at `previousTimestamp`, which it returns to if the barber declines or
   * does not answer in time.
   */
  rescheduleFromStatus?: BookingStatus | null;
  /** True while such a request is stored; lets the old time be found by barber. */
  rescheduleOpen?: boolean;
  requestKey?: string;
  cancelledBy?: CancellationParty | null;
  completedAt?: string | null;
  /** Sum of service prices at completion time (minor units, e.g. UZS) */
  serviceTotal?: number | null;
  clientArrivalResponse?: 'yes' | 'no' | null;
  clientArrivalConfirmedAt?: string | null;
  barberArrivalResponse?: 'yes' | 'no' | null;
  barberArrivalConfirmedAt?: string | null;
  kind?: BookingKind;
  /** Walk-ins only: the name the barber typed. */
  guestName?: string;
  guestPhone?: string;
  /** Walk-ins: a note on the visit. Time blocks: what the time is for. */
  note?: string;
  /** Time blocks only: length in minutes (a multiple of 30). */
  durationMinutes?: number;
  /** Time blocks only: shared by every occurrence of a repeating block. */
  seriesId?: string;
  repeat?: BlockRepeat;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Row in `bookingServices` linking a booking to a barber service */
export interface BookingServiceLink {
  id: string;
  bookingId: string;
  serviceId: string;
  service?: BarberService;
}

export interface BookingCreateRequest {
  barberId: string;
  clientId: string;
  serviceIds: string[];
  timestamp: string;
  /** Sent by the app; the same value again is the same request, not a new one. */
  requestKey?: string;
}

export interface BookingDetails {
  bookingId: string;
  clientFirstName: string;
  clientLastName: string;
  /** Only filled in for the barber's own bookings. */
  clientPhone?: string;
  timestamp: string;
  status: BookingStatus;
  services: Array<{
    name: string;
    price: number;
    durationMinutes?: number;
  }>;
  /** Left out for a client's own booking. */
  kind?: BookingKind;
  note?: string;
  /** Time blocks only. */
  durationMinutes?: number;
  seriesId?: string;
  repeat?: BlockRepeat;
  /** A booking that was moved: the time it had before. */
  previousTimestamp?: string;
  /** A client asked to move an agreed visit: declining keeps them at this time. */
  agreedTimestamp?: string;
  /** The client's account, for a client's own booking. */
  clientId?: string;
}

export interface BookingResponse {
  id: string;
  barberId: string;
  clientId: string;
  client?: ClientResponse;
  services?: BarberService[];
  timestamp: string;
  status?: BookingStatus;
  declineReason?: string | null;
  cancellationReason?: string | null;
  previousTimestamp?: string | null;
  clientRescheduleCount?: number;
  cancelledBy?: CancellationParty | null;
  completedAt?: string | null;
  clientArrivalResponse?: 'yes' | 'no' | null;
  clientArrivalConfirmedAt?: string | null;
  barberArrivalResponse?: 'yes' | 'no' | null;
  barberArrivalConfirmedAt?: string | null;
  kind?: BookingKind;
  guestName?: string;
  note?: string;
  updatedAt?: Date;
}

/** Mobile contract shape (snake_case JSON) */
export interface BookingContract {
  id: string;
  status: BookingStatus;
  timestamp: string;
  previous_timestamp: string | null;
  /** How many times the client has moved this booking. */
  client_reschedule_count: number;
  cancellation_reason: string | null;
  barber_id: string;
  client_id: string;
  services: Array<{
    id: string;
    name: string;
    price: number;
    durationMinutes?: number;
  }>;
  updated_at: string;
  /** Present on completed bookings in the client's history. */
  reviewed?: boolean;
  client_arrival_response: 'yes' | 'no' | null;
  client_arrival_confirmed_at: string | null;
  barber_arrival_response: 'yes' | 'no' | null;
  barber_arrival_confirmed_at: string | null;
}
