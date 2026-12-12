// HTTP client for the Express API (backend/api). NOT Firebase Functions.
//
// Endpoints consumed by the vertical slice:
//   POST /auth/client/login                → JWT + client
//   GET  /client/getMe                     → ClientProfile
//   GET  /client/banner                    → top barbers (used for Home list)
//   GET  /client/bookings?barber_id&date   → existing bookings for that barber/day
//   POST /client/bookings                  → create booking
//   POST /client/bookings/:id/cancel       → cancel booking
//
// Auth: Bearer JWT injected from the auth store. On 401 we clear the session.

import axios, { AxiosError, isAxiosError, type AxiosInstance } from 'axios';
import { DEFAULT_MOBILE_API_BASE_URL } from '@my-barber/config';
import { useAuthStore } from './auth';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ??
  DEFAULT_MOBILE_API_BASE_URL;

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((cfg) => {
  const token = useAuthStore.getState().token;
  if (token) {
    cfg.headers = cfg.headers ?? {};
    (cfg.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  return cfg;
});

// What the server says when it refuses the token itself, not the password or code in the request.
const REFUSED_TOKEN = new Set([
  'Invalid token',
  'Token expired',
  'Token is required',
  'Authorization header is required',
]);

/**
 * The server no longer accepts this session: the token is refused (401), or
 * the account it points to is gone (404 on getMe or the language sync, e.g. a deleted account).
 * Keeping the user inside the app then shows empty screens with no way out.
 * A 401 from /auth/* for a mistyped password or code keeps the user signed in.
 */
export function endsSession(err: Pick<AxiosError, 'response' | 'config'>): boolean {
  const status = err.response?.status;
  const url = err.config?.url ?? '';
  if (status === 401) {
    if (!url.startsWith('/auth/')) return true;
    const message = (err.response?.data as { error?: unknown } | undefined)?.error;
    return typeof message === 'string' && REFUSED_TOKEN.has(message);
  }
  return status === 404 && /\/(client|barber)\/(getMe|locale)$/.test(url);
}

api.interceptors.response.use(
  async (r) => {
    const next = r.headers?.['x-session-token'];
    const sent = r.config.headers?.['Authorization'];
    if (typeof next === 'string' && typeof sent === 'string') {
      await useAuthStore.getState().renewToken(sent.replace('Bearer ', ''), next);
    }
    return r;
  },
  async (err: AxiosError) => {
    // An answer to a token already replaced says nothing about the current one.
    const sent = err.config?.headers?.['Authorization'];
    const current = useAuthStore.getState().token;
    if (endsSession(err) && (!sent || sent === `Bearer ${current}`)) {
      const { clearSession, status } = useAuthStore.getState();
      if (status === 'authenticated') {
        await clearSession();
      }
    }
    return Promise.reject(err);
  },
);

// ---- Typed endpoint helpers ----

import type {
  BarberRegisterRequest,
  BookingContract,
  BookingCreateRequest,
  ClientRegisterRequest,
} from '@my-barber/types';
import type { BarberProfile, ClientProfile } from './auth';
import type { BarberLocationWire } from './maps';

interface OkData<T> {
  ok: true;
  data: T;
}

export interface LoginResponse {
  client: ClientProfile;
  token: string;
}

export interface BarberLoginResponse {
  barber: BarberProfile;
  services?: string[];
  token: string;
}

export async function loginClient(
  username: string,
  password: string,
): Promise<LoginResponse> {
  const r = await api.post<OkData<LoginResponse>>('/auth/client/login', {
    username,
    password,
  });
  return r.data.data;
}

export async function loginBarber(
  username: string,
  password: string,
): Promise<BarberLoginResponse> {
  const r = await api.post<OkData<BarberLoginResponse>>('/auth/barber/login', {
    username,
    password,
  });
  return r.data.data;
}

/** Removes the signed-in account for good; the password confirms it. */
export async function deleteAccount(password: string): Promise<void> {
  await api.post('/auth/delete-account', { password });
}

/** Asks the API to send a one-time code to the phone (a mock for now). */
export async function sendOtp(phone: string): Promise<void> {
  await api.post('/auth/otp/send', { phone });
}

/** Checks the code; the token it returns goes with the registration request. */
export async function verifyOtp(phone: string, code: string): Promise<string> {
  const r = await api.post<OkData<{ verificationToken: string }>>('/auth/otp/verify', {
    phone,
    code,
  });
  return r.data.data.verificationToken;
}

/** Sets a new password for the account behind a phone the person has confirmed. */
export async function resetPassword(body: {
  role: 'client' | 'barber';
  phone: string;
  verificationToken: string;
  newPassword: string;
}): Promise<void> {
  await api.post('/auth/password/reset', body);
}

export async function registerClient(
  body: ClientRegisterRequest,
): Promise<LoginResponse> {
  const r = await api.post<OkData<LoginResponse>>('/auth/client/register', body);
  return r.data.data;
}

export async function registerBarber(
  body: BarberRegisterRequest,
): Promise<BarberLoginResponse> {
  const r = await api.post<OkData<BarberLoginResponse>>('/auth/barber/register', body);
  return r.data.data;
}

export async function getMe(): Promise<ClientProfile> {
  const r = await api.get<OkData<ClientProfile>>('/client/getMe');
  return r.data.data;
}

// PUT /client/update-avatar expects JSON with a base64 data URL (or
// {data, filename, mimeType}) under `avatar`, despite the multipart/form-data
// swagger doc — see backend/api/middleware/upload.ts's uploadSingle.
export async function uploadClientAvatar(base64DataUrl: string): Promise<string | undefined> {
  const r = await api.put<{ ok: boolean; message: string; file?: { url: string } }>(
    '/client/update-avatar',
    { avatar: base64DataUrl },
  );
  return r.data.file?.url;
}

// Server returns full barber objects on /client/banner — we keep the parts
// the UI needs and let extra fields pass through. Mirrors BarberResponse in
// backend/api/models/barber.ts.
export interface ApiBarber {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  avatar?: string;
  images?: string[];
  services?: ApiService[];
  ratingAverage?: number;
  ratingCount?: number;
  /** Weekdays the barber does not work (0 is Sunday). */
  daysOff?: number[];
}

export interface ApiService {
  id: string;
  barberId: string;
  name: string;
  price: number;
  durationMinutes?: number;
  isActive?: boolean;
  /**
   * Stable identifier PUT /barber/services uses to match a line item against
   * an existing one (update) vs. create a new one — see wireToApiService.
   * Despite the name, upsertBarberServicesLineItems never validates this
   * against the real services catalog (GET /public/services/catalog), so a
   * client-generated id works fine for custom (non-catalog) services.
   */
  catalogServiceId?: string | null;
}

export async function getBanner(): Promise<ApiBarber[]> {
  const r = await api.get<OkData<ApiBarber[]>>('/client/banner');
  return r.data.data ?? [];
}

// Full barber list for map / search — includes location, ratings, services.
// Mirrors BarberResponse from backend/api/models/barber.ts.
export interface ApiBarberFull extends ApiBarber {
  location?: BarberLocationWire;
  birthDate?: string;
  workingHours?: string;
  experienceYears?: number;
  title?: string;
  bio?: string;
  images?: string[];
  approvalStatus?: string;
  approvalMessage?: string;
}

interface BarberListPayload {
  barbers: ApiBarberFull[];
  page?: number;
  limit?: number;
  total?: number;
}

/** Without an account the open list is read; it carries no phone numbers. */
function barbersPath(): string {
  return useAuthStore.getState().token ? '/client/barbers' : '/public/barbers';
}

export async function getBarbers(
  page = 0,
  limit = 50,
): Promise<ApiBarberFull[]> {
  try {
    const r = await api.get<OkData<ApiBarberFull[]>>(barbersPath(), {
      params: { page, limit },
    });
    return r.data.data ?? [];
  } catch (err) {
    // Staging may not have /client/barbers deployed yet; /barber/ is the legacy list.
    if (
      isAxiosError(err) &&
      (err.response?.status === 404 || err.response?.status === 405)
    ) {
      const r = await api.get<OkData<BarberListPayload>>('/barber/', {
        params: { page, limit },
      });
      return r.data.data?.barbers ?? [];
    }
    throw err;
  }
}

/** One barber, for those past the first page of the list. Null when not available. */
export async function getBarber(id: string): Promise<ApiBarberFull | null> {
  try {
    const r = await api.get<OkData<ApiBarberFull>>(`${barbersPath()}/${id}`);
    return r.data.data;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) return null;
    throw err;
  }
}

export interface ApiBarberReview {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

// GET /barbers/:barberId/reviews is mounted unauthenticated at the router
// root (backend/api/routes/public.ts), not under /client — no author name is
// returned (reviews only carry clientId), so the UI shows a generic label.
export async function getBarberReviews(barberId: string): Promise<ApiBarberReview[]> {
  const r = await api.get<
    OkData<{
      items: Array<{
        id: string;
        booking_id: string;
        rating: number;
        comment: string;
        created_at: string;
      }>;
      next_cursor: string | null;
    }>
  >(`/barbers/${barberId}/reviews`);
  return (r.data.data?.items ?? []).map((x) => ({
    id: x.id,
    bookingId: x.booking_id,
    rating: x.rating,
    comment: x.comment,
    createdAt: x.created_at,
  }));
}

// GET/POST/DELETE /client/favorites — returns the same BarberResponse shape
// as /client/barbers, so favorites reuse the same ApiBarberFull barber cards.
export async function getFavoriteBarbers(): Promise<ApiBarberFull[]> {
  const r = await api.get<OkData<ApiBarberFull[]>>('/client/favorites');
  return r.data.data ?? [];
}

export async function addFavoriteBarber(barberId: string): Promise<void> {
  await api.post('/client/favorites', { barberId });
}

export async function removeFavoriteBarber(barberId: string): Promise<void> {
  await api.delete(`/client/favorites/${barberId}`);
}

// Bookings list. The wire format is the legacy `BookingResponse`-ish shape
// emitted by clientService.getClientBookings — it's not the new
// BookingContract. The slot grid only needs `timestamp` + service durations.
export interface ApiExistingBooking {
  /** The slot list names a booking by `bookingId`; other lists use `id`. */
  id?: string;
  bookingId?: string;
  timestamp: string;
  status?: string;
  services?: ApiService[];
}

export async function getBookingsForBarberDay(
  barberId: string,
  isoDate: string,
): Promise<ApiExistingBooking[]> {
  const r = await api.get<OkData<ApiExistingBooking[]>>('/client/bookings', {
    params: { barber_id: barberId, date: isoDate },
  });
  return r.data.data ?? [];
}

export async function createBooking(
  body: BookingCreateRequest,
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract; services: string[] }>>(
    '/client/bookings',
    body,
    // Tapping again after a lost answer asks for the same booking, not another.
    {
      headers: {
        'Idempotency-Key': [body.barberId, body.timestamp, ...body.serviceIds].join('|'),
      },
    },
  );
  return r.data.data.booking;
}

export async function cancelBooking(
  bookingId: string,
  reason: string | null = null,
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/client/bookings/${encodeURIComponent(bookingId)}/cancel`,
    { reason },
  );
  return r.data.data.booking;
}

export async function confirmClientArrival(
  bookingId: string,
  response: 'yes' | 'no',
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/client/bookings/${encodeURIComponent(bookingId)}/arrival-confirm`,
    { response },
  );
  return r.data.data.booking;
}

export async function getClientArrivalPending(): Promise<BookingContract[]> {
  const r = await api.get<OkData<{ bookings: BookingContract[] }>>(
    '/client/bookings/arrival-pending',
  );
  return r.data.data.bookings ?? [];
}

/** Client's own upcoming bookings (any barber) — used to schedule local arrival-check-in reminders ahead of time. */
/** How many upcoming bookings one request returns; a full page may not be all of them. */
export const UPCOMING_BOOKINGS_LIMIT = 20;

export async function getClientUpcomingBookings(): Promise<BookingContract[]> {
  const r = await api.get<OkData<{ items: BookingContract[] }>>(
    '/client/bookings',
    { params: { status: 'upcoming', limit: UPCOMING_BOOKINGS_LIMIT } },
  );
  return r.data.data.items ?? [];
}

/** Client's completed bookings (any barber) — used to derive the real "book again" rail on Home. */
export async function getClientCompletedBookings(limit = 30): Promise<BookingContract[]> {
  const r = await api.get<OkData<{ items: BookingContract[] }>>(
    '/client/bookings',
    { params: { status: 'completed', limit } },
  );
  return r.data.data.items ?? [];
}

export type ReportTarget = 'barber' | 'client' | 'review';
export type ReportReason = 'offensive' | 'spam' | 'other';

/** Sends a complaint to the moderators. */
export async function reportContent(
  targetType: ReportTarget,
  targetId: string,
  reason: ReportReason,
): Promise<void> {
  await api.post('/reports', { target_type: targetType, target_id: targetId, reason });
}

/** The other person can no longer book with, or show up for, this account. */
export async function blockUser(userId: string): Promise<void> {
  await api.post('/blocks', { blocked_user_id: userId });
}

/** Registers this device's Expo push token for the client — see pushToken.ts. */
export async function registerClientDeviceId(deviceId: string): Promise<void> {
  await api.put('/client/update-device-id', { deviceId });
}

/** Clears the client's stored push token (sign-out). */
export async function clearClientPushToken(): Promise<void> {
  await api.delete('/client/push-token');
}

/** Syncs the app's language setting so push/inbox notification copy matches it — see localeSync.ts. */
export async function updateClientLocale(locale: 'uz' | 'ru'): Promise<void> {
  await api.put('/client/locale', { locale });
}

/** Unread notification count for the current user (either role) — drives the bell's badge dot. */
export async function getUnreadNotificationCount(): Promise<number> {
  const r = await api.get<OkData<{ unread_count: number }>>(
    '/notifications',
    { params: { limit: 1 } },
  );
  return r.data.data.unread_count ?? 0;
}

// ---- Barber endpoints ----

export interface BarberMeResponse {
  barber: BarberProfile;
  services: ApiService[];
}

export async function getBarberMe(): Promise<BarberMeResponse> {
  const r = await api.get<OkData<BarberMeResponse>>('/barber/getMe');
  return r.data.data;
}

// PUT /barber/update-avatar — same JSON-base64-not-multipart contract as
// uploadClientAvatar (see backend/api/middleware/upload.ts's uploadSingle).
export async function uploadBarberAvatar(base64DataUrl: string): Promise<string | undefined> {
  const r = await api.put<{ ok: boolean; message: string; file?: { url: string } }>(
    '/barber/update-avatar',
    { avatar: base64DataUrl },
  );
  return r.data.file?.url;
}

// POST /barber/add-image expects JSON { images: string[] } of base64 data
// URLs (or {data, filename, mimeType} objects) — up to 5 per call, mirrors
// uploadClientAvatar's JSON-not-multipart contract. Returns the newly
// uploaded photos' signed URLs, in the same order as the request.
export async function uploadBarberPortfolioImages(
  base64DataUrls: string[],
): Promise<string[]> {
  const r = await api.post<{ ok: boolean; message: string; files?: { url: string }[] }>(
    '/barber/add-image',
    { images: base64DataUrls },
  );
  return (r.data.files ?? []).map((f) => f.url);
}

// DELETE /barber/images/:index removes a portfolio photo and its S3 object.
// `uri` is the address the app shows; the server finds the photo by it, so a
// list that shifted after another removal never loses the wrong one.
export async function deleteBarberPortfolioImage(index: number, uri?: string): Promise<void> {
  await api.delete(`/barber/images/${index}`, { data: { ref: uri } });
}

export interface BarberBookingDetail {
  bookingId: string;
  clientFirstName: string;
  clientLastName: string;
  /** Empty when the API does not send it. */
  clientPhone?: string;
  timestamp: string;
  services: { name: string; price: number; durationMinutes?: number }[];
  status?: string;
  /** Left out for a client's own booking. */
  kind?: 'walk_in' | 'time_block';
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

export type BlockRepeat = 'none' | 'daily' | 'weekdays' | 'weekly';

/** Every booking; time blocks are left out unless a day or range is asked for. */
export async function getBarberBookings(
  date?: string,
): Promise<BarberBookingDetail[]> {
  const r = await api.get<OkData<BarberBookingDetail[]>>('/barber/bookings', {
    params: date ? { date } : undefined,
  });
  return r.data.data ?? [];
}

/** Only what waits for an answer or was refused: the requests screen and its badge. */
export async function getBarberRequests(): Promise<BarberBookingDetail[]> {
  const r = await api.get<OkData<BarberBookingDetail[]>>('/barber/bookings', {
    params: { view: 'requests' },
  });
  return r.data.data ?? [];
}

/** Bookings and blocked time for the days `[from, to)`, as `YYYY-MM-DD`. */
export async function getBarberBookingsRange(
  from: string,
  to: string,
): Promise<BarberBookingDetail[]> {
  const r = await api.get<OkData<BarberBookingDetail[]>>('/barber/bookings', {
    params: { from, to },
  });
  return r.data.data ?? [];
}

export interface WalkInInput {
  /** ISO instant of the start. */
  timestamp: string;
  serviceIds: string[];
  guestName: string;
  guestPhone?: string;
  note?: string;
}

/** Writes down a client who has no account. */
export async function createWalkIn(input: WalkInInput): Promise<string> {
  const r = await api.post<OkData<{ bookingId: string }>>('/barber/bookings/walk-in', input);
  return r.data.data.bookingId;
}

export interface TimeBlockInput {
  timestamp: string;
  durationMinutes: number;
  note?: string;
  repeat: BlockRepeat;
}

export interface TimeBlockResult {
  bookingId: string | null;
  seriesId: string | null;
  created: number;
  /** Days left out because a booking was already there. */
  skipped: { timestamp: string; bookingId: string }[];
}

/** Blocks the barber's own time; clients see it as taken. */
export async function createTimeBlock(input: TimeBlockInput): Promise<TimeBlockResult> {
  const r = await api.post<OkData<TimeBlockResult>>('/barber/time-blocks', input);
  return r.data.data;
}

/** `future` also ends a repeating block, so it is not written again. */
export async function deleteTimeBlock(
  blockId: string,
  scope: 'one' | 'future' = 'one',
): Promise<void> {
  await api.delete(`/barber/time-blocks/${encodeURIComponent(blockId)}`, { params: { scope } });
}

/** The client asks to move a booking; the barber still has to confirm the new time. */
export async function rescheduleClientBooking(
  bookingId: string,
  timestamp: string,
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/client/bookings/${encodeURIComponent(bookingId)}/reschedule`,
    { timestamp },
  );
  return r.data.data.booking;
}

export async function rescheduleBarberBooking(
  bookingId: string,
  timestamp: string,
  reason: string | null = null,
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/barber/bookings/${encodeURIComponent(bookingId)}/reschedule`,
    { timestamp, reason },
  );
  return r.data.data.booking;
}

/** Answers a new request. Later steps have their own endpoints below. */
export async function patchBookingStatus(
  bookingId: string,
  status: 'confirmed' | 'declined',
  reason?: string | null,
): Promise<BookingContract> {
  const r = await api.patch<OkData<{ booking: BookingContract }>>(
    `/barber/bookings/${encodeURIComponent(bookingId)}/status`,
    { status, reason },
  );
  return r.data.data.booking;
}

async function postBarberBooking(
  bookingId: string,
  action: 'cancel' | 'complete' | 'no-show',
  body: Record<string, unknown> = {},
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/barber/bookings/${encodeURIComponent(bookingId)}/${action}`,
    body,
  );
  return r.data.data.booking;
}

export function cancelBarberBooking(
  bookingId: string,
  reason: string | null = null,
): Promise<BookingContract> {
  return postBarberBooking(bookingId, 'cancel', { reason });
}

export function completeBooking(bookingId: string): Promise<BookingContract> {
  return postBarberBooking(bookingId, 'complete');
}

export function markNoShow(bookingId: string): Promise<BookingContract> {
  return postBarberBooking(bookingId, 'no-show');
}

export async function createReview(
  bookingId: string,
  rating: number,
  comment: string,
): Promise<void> {
  await api.post(`/client/bookings/${encodeURIComponent(bookingId)}/review`, {
    rating,
    comment,
  });
}

export async function confirmBarberArrival(
  bookingId: string,
  response: 'yes' | 'no',
): Promise<BookingContract> {
  const r = await api.post<OkData<{ booking: BookingContract }>>(
    `/barber/bookings/${encodeURIComponent(bookingId)}/arrival-confirm`,
    { response },
  );
  return r.data.data.booking;
}

export async function getBarberArrivalPending(): Promise<BookingContract[]> {
  const r = await api.get<OkData<{ bookings: BookingContract[] }>>(
    '/barber/bookings/arrival-pending',
  );
  return r.data.data.bookings ?? [];
}

/** Registers this device's Expo push token for the barber — see pushToken.ts. */
export async function registerBarberDeviceId(deviceId: string): Promise<void> {
  await api.put('/barber/update-device-id', { deviceId });
}

/** Clears the barber's stored push token (sign-out). */
export async function clearBarberPushToken(): Promise<void> {
  await api.delete('/barber/push-token');
}

/** Syncs the app's language setting so push/inbox notification copy matches it — see localeSync.ts. */
export async function updateBarberLocale(locale: 'uz' | 'ru'): Promise<void> {
  await api.put('/barber/locale', { locale });
}

export interface EarningsSummary {
  currency: string;
  gross_total: number;
  completed_bookings: number;
  cancelled_bookings: number;
  no_show_bookings: number;
}

export interface DailyEarning {
  date: string;
  gross_total: number;
  completed_bookings: number;
}

export interface EarningsBooking {
  booking_id: string;
  timestamp: string;
  client_name: string;
  service_total: number;
  status: string;
}

export interface EarningsResponse {
  summary: EarningsSummary;
  daily: DailyEarning[];
  bookings: EarningsBooking[];
}

export async function getBarberEarnings(
  from: string,
  to: string,
): Promise<EarningsResponse> {
  const r = await api.get<OkData<EarningsResponse>>('/barber/earnings', {
    params: { from, to },
  });
  return r.data.data;
}

export async function updateBarberProfile(
  body: Partial<BarberProfile>,
): Promise<{ ok: boolean; message: string }> {
  const r = await api.put<{ ok: boolean; message: string }>('/barber/update', body);
  return r.data;
}

// GET/PUT /barber/services speak snake_case with a required
// catalog_service_id per item — a different wire shape than ApiService
// (camelCase, used everywhere else). Convert at the boundary so the rest of
// the app never has to think about it.
interface BarberServiceWire {
  id: string;
  catalog_service_id: string | null;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
}

function wireToApiService(w: BarberServiceWire, barberId: string): ApiService {
  return {
    id: w.id,
    barberId,
    name: w.name,
    price: w.price,
    durationMinutes: w.duration_minutes,
    isActive: w.is_active,
    catalogServiceId: w.catalog_service_id,
  };
}

export async function getBarberServices(): Promise<ApiService[]> {
  const r = await api.get<OkData<{ services: BarberServiceWire[] }>>('/barber/services');
  const barberId = useAuthStore.getState().barber?.id ?? '';
  return (r.data.data.services ?? []).map((w) => wireToApiService(w, barberId));
}

export async function updateBarberServices(
  services: Array<Omit<ApiService, 'id' | 'barberId'>>,
): Promise<ApiService[]> {
  const payload = services.map((s) => ({
    // A brand-new service (added client-side, never saved) has no id yet —
    // fall back to generating one so catalog_service_id.notEmpty() passes
    // and this same service updates in place on subsequent saves instead of
    // being duplicated.
    catalog_service_id: s.catalogServiceId ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: s.name,
    price: s.price,
    duration_minutes: s.durationMinutes ?? 30,
    is_active: s.isActive ?? true,
  }));
  const r = await api.put<OkData<{ services: BarberServiceWire[] }>>('/barber/services', {
    services: payload,
  });
  const barberId = useAuthStore.getState().barber?.id ?? '';
  return (r.data.data.services ?? []).map((w) => wireToApiService(w, barberId));
}

export async function deleteBarberService(serviceId: string): Promise<ApiService[]> {
  const r = await api.delete<OkData<{ services: ApiService[] }>>(
    `/barber/services/${encodeURIComponent(serviceId)}`,
  );
  return r.data.data.services ?? [];
}
