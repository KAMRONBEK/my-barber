// Client for the `/admin/*` routes of the API. Every answer is `{ ok, data }`;
// a failed call throws an `ApiError` with the message the server gave.

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface AdminBarber {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  title?: string;
  bio?: string;
  workingHours: string;
  experienceYears?: number;
  avatar?: string;
  images: string[];
  services?: { id?: string; name?: string }[];
  approvalStatus?: ApprovalStatus;
  approvalMessage?: string;
  approvalDecidedBy?: string;
  approvalDecidedAt?: string;
  ratingAverage?: number;
  ratingCount?: number;
}

export interface BarberPage {
  barbers: AdminBarber[];
  page: number;
  limit: number;
  total: number;
}

export interface StatsSummary {
  barbersByApprovalStatus: Record<ApprovalStatus | 'unknown', number>;
  bookingsLast7Days: number;
  bookingsLast30Days: number;
  reportsNew: number;
}

export type ReportStatus = 'submitted' | 'in_review' | 'resolved' | 'dismissed';

export interface AdminReport {
  id: string;
  status: ReportStatus;
  reason: string;
  description: string;
  createdAt: string;
  reporter: { id: string; type: string; name?: string };
  target: { type: 'barber' | 'client' | 'booking' | 'review'; id: string; label?: string };
  attachments: string[];
  note?: string;
  handledBy?: string;
  handledAt?: string;
}

export interface ReportPage {
  reports: AdminReport[];
  page: number;
  limit: number;
  total: number;
}

export interface AdminClient {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  username: string;
  createdAt?: string;
  bookingsCount: number;
  blocked: boolean;
}

export interface ClientPage {
  clients: AdminClient[];
  page: number;
  limit: number;
  total: number;
}

export type BookingStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'rescheduled'
  | 'completed'
  | 'no_show';

export interface AdminBooking {
  id: string;
  timestamp: string;
  status: BookingStatus;
  kind: 'booking' | 'walk_in';
  barber: { id: string; name?: string };
  client: { id?: string; name?: string; guest: boolean };
  serviceTotal?: number;
  cancelledBy?: string;
}

export interface BookingPage {
  bookings: AdminBooking[];
  page: number;
  limit: number;
  total: number;
}

export type Audience = 'barbers' | 'clients' | 'all';

export interface BroadcastText {
  title: string;
  body: string;
}

export interface Broadcast {
  id: string;
  audience: Audience;
  ru?: BroadcastText;
  uz?: BroadcastText;
  createdAt: string;
  createdBy?: string;
  recipients: number;
  devices: number;
  accepted: number;
  rejected: number;
}

export interface Banner {
  title?: string;
  body?: string;
  imageRef?: string;
  active?: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Server messages are in English; the dashboard speaks Russian. */
const KNOWN_ERRORS: Record<string, string> = {
  'Client not found': 'Клиент не найден',
  'Barber not found': 'Барбер не найден',
  'Validation failed': 'Проверьте введённые данные',
  'The title or the text is too long': 'Заголовок или текст слишком длинные',
  'A title and a text are required': 'Нужны заголовок и текст',
  'This message was just sent to the same people': 'Такое сообщение только что отправлено этим же людям',
};

function russianError(status: number, serverText?: string): string {
  if (serverText && /[а-яё]/i.test(serverText)) return serverText;
  if (serverText && KNOWN_ERRORS[serverText]) return KNOWN_ERRORS[serverText];
  if (status === 0) return 'Нет связи с сервером';
  if (status === 401) return 'Сессия истекла, войдите снова';
  if (status === 403) return 'Нет доступа';
  if (status === 404) return 'Не найдено';
  if (status === 409) return 'Данные уже изменились, обновите страницу';
  if (status === 429) return 'Слишком много запросов, попробуйте позже';
  if (status >= 500) return 'Ошибка сервера, попробуйте ещё раз';
  return 'Проверьте введённые данные';
}

const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function request<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiError(russianError(0), 0);
  }
  const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; error?: string } | null;
  if (!res.ok || !json || json.ok === false) {
    throw new ApiError(russianError(res.status, json?.error), res.status);
  }
  return json.data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; name: string }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  stats: (token: string) => request<StatsSummary>('/admin/stats/summary', { token }),
  barbers: (token: string, opts: { status?: ApprovalStatus; page: number; limit: number }) => {
    const q = new URLSearchParams({ page: String(opts.page), limit: String(opts.limit) });
    if (opts.status) q.set('approvalStatus', opts.status);
    return request<BarberPage>(`/admin/barbers?${q}`, { token });
  },
  setApproval: (
    token: string,
    barberId: string,
    status: Exclude<ApprovalStatus, 'pending'>,
    message?: string,
  ) =>
    request<AdminBarber>(`/admin/barbers/${encodeURIComponent(barberId)}/approval`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status, ...(message ? { message } : {}) }),
    }),
  clients: (token: string, opts: { q?: string; page: number; limit: number }) => {
    const q = new URLSearchParams({ page: String(opts.page), limit: String(opts.limit) });
    if (opts.q) q.set('q', opts.q);
    return request<ClientPage>(`/admin/clients?${q}`, { token });
  },
  client: (token: string, id: string) =>
    request<{ client: AdminClient; bookings: AdminBooking[] }>(
      `/admin/clients/${encodeURIComponent(id)}`,
      { token },
    ),
  setClientBlocked: (token: string, id: string, blocked: boolean) =>
    request<{ blocked: boolean }>(`/admin/clients/${encodeURIComponent(id)}/block`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ blocked }),
    }),
  deleteClient: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/admin/clients/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),
  bookings: (
    token: string,
    opts: { from: string; to: string; status?: BookingStatus; page: number; limit: number },
  ) => {
    const q = new URLSearchParams({
      from: opts.from,
      to: opts.to,
      page: String(opts.page),
      limit: String(opts.limit),
    });
    if (opts.status) q.set('status', opts.status);
    return request<BookingPage>(`/admin/bookings?${q}`, { token });
  },
  reports: (token: string, opts: { status?: ReportStatus; page: number; limit: number }) => {
    const q = new URLSearchParams({ page: String(opts.page), limit: String(opts.limit) });
    if (opts.status) q.set('status', opts.status);
    return request<ReportPage>(`/admin/reports?${q}`, { token });
  },
  updateReport: (token: string, id: string, status: ReportStatus, note?: string) =>
    request<AdminReport>(`/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status, ...(note ? { note } : {}) }),
    }),
  broadcastAudience: (token: string, audience: Audience) =>
    request<{ recipients: number; devices: number }>(`/admin/broadcasts/audience?audience=${audience}`, { token }),
  broadcasts: (token: string) => request<Broadcast[]>('/admin/broadcasts', { token }),
  sendBroadcast: (token: string, input: { audience: Audience; ru?: BroadcastText; uz?: BroadcastText }) =>
    request<Broadcast>('/admin/broadcasts', { method: 'POST', token, body: JSON.stringify(input) }),
  banner: (token: string) => request<Banner>('/admin/content/banner', { token }),
  saveBanner: (token: string, banner: Banner) =>
    request<Banner>('/admin/content/banner', { method: 'PUT', token, body: JSON.stringify(banner) }),
};
