import { db, COLLECTIONS } from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import { firestoreDateToIso } from '../utils/firestoreDates';
import { resolveManyMediaRefsForApi } from './fileStorage';

export type ReportTargetType = 'barber' | 'client' | 'booking' | 'review';

/** `submitted` is new; an admin moves it on from the panel. */
export const REPORT_STATUSES = [
  'submitted',
  'in_review',
  'resolved',
  'dismissed',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface AdminReport {
  id: string;
  status: ReportStatus;
  reason: string;
  description: string;
  createdAt: string;
  reporter: { id: string; type: string; name?: string };
  target: { type: ReportTargetType; id: string; label?: string };
  attachments: string[];
  note?: string;
  handledBy?: string;
  handledAt?: string;
}

export class TrustServiceClass {
  private firestore = db.getFirestore();

  async createReport(input: {
    reporterId: string;
    reporterType: 'barber' | 'client';
    target_type: ReportTargetType;
    target_id: string;
    reason: string;
    description: string;
    attachments: string[];
  }) {
    const id = uuidv4();
    await this.firestore
      .collection(COLLECTIONS.REPORTS)
      .doc(id)
      .set({
        id,
        reporterId: input.reporterId,
        reporterType: input.reporterType,
        targetType: input.target_type,
        targetId: input.target_id,
        reason: input.reason,
        description: input.description,
        attachments: input.attachments ?? [],
        status: 'submitted',
        createdAt: new Date(),
      });

    return {
      id,
      status: 'submitted',
      target_type: input.target_type,
      target_id: input.target_id,
      created_at: new Date().toISOString(),
    };
  }
}

export interface AdminReportPage {
  reports: AdminReport[];
  page: number;
  limit: number;
  total: number;
}

const fullName = (p: { firstName?: string; lastName?: string } | null) =>
  p
    ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || undefined
    : undefined;

export class AdminReportsService {
  private firestore = db.getFirestore();

  /**
   * Newest first. Reports are read in full and filtered here: a status filter
   * together with an ordering would need a composite index that has to be
   * deployed by hand, and a moderation queue stays small.
   */
  async list(options: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }): Promise<AdminReportPage> {
    const limit = Math.max(1, Math.min(options.limit || 20, 100));
    const page = Math.max(0, options.page || 0);

    const snap = await this.firestore.collection(COLLECTIONS.REPORTS).get();
    const rows = snap.docs
      .map((d: any) => ({ id: d.id, ...d.data() }) as Record<string, any>)
      .filter(
        r => !options.status || (r.status ?? 'submitted') === options.status
      )
      .sort((a, b) =>
        firestoreDateToIso(b.createdAt).localeCompare(
          firestoreDateToIso(a.createdAt)
        )
      );

    const slice = rows.slice(page * limit, page * limit + limit);
    const reports = await Promise.all(slice.map(r => this.toAdminReport(r)));
    return { reports, page, limit, total: rows.length };
  }

  /** Throws an Error with `.statusCode` 404 when the report does not exist. */
  async update(
    id: string,
    input: { status: ReportStatus; note?: string; handledBy?: string }
  ): Promise<AdminReport> {
    const ref = this.firestore.collection(COLLECTIONS.REPORTS).doc(id);
    const doc = await ref.get();
    if (!doc.exists) {
      const err = new Error('Report not found') as Error & {
        statusCode: number;
      };
      err.statusCode = 404;
      throw err;
    }
    await ref.update({
      status: input.status,
      note: input.note?.trim() || null,
      handledBy: input.handledBy ?? null,
      handledAt: new Date(),
    });
    const updated = await ref.get();
    return this.toAdminReport({ id, ...(updated.data() as object) });
  }

  async countNew(): Promise<number> {
    const snap = await this.firestore
      .collection(COLLECTIONS.REPORTS)
      .where('status', '==', 'submitted')
      .count()
      .get();
    return snap.data().count;
  }

  private async toAdminReport(r: Record<string, any>): Promise<AdminReport> {
    const [reporterName, targetLabel, attachments] = await Promise.all([
      this.personName(r.reporterType, r.reporterId),
      this.targetLabel(r.targetType, r.targetId),
      resolveManyMediaRefsForApi(r.attachments ?? []).catch(
        () => (r.attachments ?? []) as string[]
      ),
    ]);
    return {
      id: r.id,
      status: r.status ?? 'submitted',
      reason: r.reason ?? '',
      description: r.description ?? '',
      createdAt: firestoreDateToIso(r.createdAt),
      reporter: { id: r.reporterId, type: r.reporterType, name: reporterName },
      target: { type: r.targetType, id: r.targetId, label: targetLabel },
      attachments,
      note: r.note ?? undefined,
      handledBy: r.handledBy ?? undefined,
      handledAt: r.handledAt ? firestoreDateToIso(r.handledAt) : undefined,
    };
  }

  private async personName(
    type: string,
    id: string
  ): Promise<string | undefined> {
    const { barberService } = await import('./barberService');
    const { clientService } = await import('./clientService');
    try {
      return fullName(
        type === 'barber'
          ? await barberService.getBarberById(id)
          : await clientService.getClientById(id)
      );
    } catch {
      return undefined;
    }
  }

  private async targetLabel(
    type: ReportTargetType,
    id: string
  ): Promise<string | undefined> {
    if (type === 'barber' || type === 'client') {
      return this.personName(type, id);
    }
    if (type === 'booking') {
      const { bookingService } = await import('./bookingService');
      try {
        return (await bookingService.getBookingById(id))?.timestamp;
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
}

export const trustService = new TrustServiceClass();
export const adminReportsService = new AdminReportsService();
