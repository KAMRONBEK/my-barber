/** Firestore root names shared by Admin SDK and Jest mocks (no runtime env coupling). */
export const COLLECTIONS = {
  BARBERS: 'barbers',
  CLIENTS: 'clients',
  BARBER_SERVICES: 'barberServices',
  BOOKINGS: 'bookings',
  BOOKING_SERVICES: 'bookingServices',
  NOTIFICATIONS: 'notifications',
  REVIEWS: 'reviews',
  REPORTS: 'reports',
  /** Admin push broadcasts, kept as a history */
  BROADCASTS: 'broadcasts',
  /** Telegram code requests per phone (request id, send times) */
  OTP_REQUESTS: 'otp_requests',
  SERVICE_CATALOG: 'serviceCatalog',
  BLOCKS: 'blocks',
  /** CMS-style config docs (e.g. banner under `banner`) */
  CMS: 'cms',
  FAVORITES: 'favorites',
  /** Lock documents that keep usernames unique (services/usernameRegistry.ts) */
  USERNAMES: 'usernames',
  /** One lock document per barber; serialises booking writes */
  BOOKING_LOCKS: 'bookingLocks',
} as const;
