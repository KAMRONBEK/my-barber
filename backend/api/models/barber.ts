export interface LatLng {
  latitude: string;
  longitude: string;
}

export type BarberApprovalStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended';

export interface BarberService {
  id: string;
  barberId: string;
  name: string;
  price: number;
  catalogServiceId?: string;
  durationMinutes?: number;
  isActive?: boolean;
  /** Removed by the barber. The document stays for past bookings. */
  deletedAt?: unknown;
}

export interface Barber {
  id: string;
  username: string;
  password?: string; // Only used during creation/update, not returned in responses
  firstName: string;
  lastName: string;
  phone: string;
  location: LatLng;
  birthDate: string;
  workingHours: string;
  /** Weekdays the barber does not work (0 is Sunday). */
  daysOff?: number[];
  experienceYears?: number;
  title?: string;
  bio?: string;
  avatar?: string;
  images: string[];
  deviceId?: string;
  /** App language, synced from the mobile client — drives push/inbox notification copy. */
  locale?: 'uz' | 'ru';
  services?: BarberService[];
  approvalStatus?: BarberApprovalStatus;
  approvalMessage?: string;
  /** Who made the last moderation decision (admin login or id) and when. */
  approvalDecidedBy?: string;
  approvalDecidedAt?: Date;
  ratingAverage?: number;
  ratingCount?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface BarberCreateRequest {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  location: LatLng;
  birthDate: string;
  workingHours: string;
}

export interface BarberLoginRequest {
  username: string;
  password: string;
}

export interface BarberUpdateRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  location?: LatLng;
  birthDate?: string;
  workingHours?: string;
  daysOff?: number[];
  experienceYears?: number;
  title?: string;
  bio?: string;
}

export interface BarberCredentialsUpdateRequest {
  username: string;
  password: string;
}

export interface BarberDeviceUpdateRequest {
  deviceId: string;
}

export interface BarberResponse {
  id: string;
  /** Omitted from client-facing responses. */
  username?: string;
  firstName: string;
  lastName: string;
  phone: string;
  location: LatLng;
  /** Omitted from client-facing responses. */
  birthDate?: string;
  workingHours: string;
  /** Weekdays the barber does not work (0 is Sunday). */
  daysOff?: number[];
  experienceYears?: number;
  title?: string;
  bio?: string;
  avatar?: string;
  images: string[];
  services?: BarberService[];
  approvalStatus?: BarberApprovalStatus;
  approvalMessage?: string;
  /** Filled for the admin list only. */
  approvalDecidedBy?: string;
  approvalDecidedAt?: string;
  ratingAverage?: number;
  ratingCount?: number;
}

export interface BarberListResponse {
  barbers: BarberResponse[];
  page: number;
  limit: number;
  total: number;
}
