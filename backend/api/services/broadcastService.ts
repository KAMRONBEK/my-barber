import { v4 as uuidv4 } from 'uuid';
import { Expo } from 'expo-server-sdk';
import { db, COLLECTIONS } from '../config/database';
import { firestoreDateToIso } from '../utils/firestoreDates';
import { logger } from '../utils/logger';
import { notificationService } from './notificationService';

/**
 * An admin's message to every barber, every client or everyone: a row in each
 * person's notification inbox, and a push to each device that has a token.
 * Barbers who are not approved and clients who are blocked are left out.
 */

export type Audience = 'barbers' | 'clients' | 'all';
export const AUDIENCES: Audience[] = ['barbers', 'clients', 'all'];

export interface BroadcastText {
  title: string;
  body: string;
}

export const MAX_TITLE_LENGTH = 65;
export const MAX_BODY_LENGTH = 240;
/** The same message to the same people twice within this time is refused. */
export const DUPLICATE_WINDOW_MS = 60_000;

export interface BroadcastRecord {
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

interface Recipient {
  id: string;
  type: 'barber' | 'client';
  locale?: string;
  token?: string;
}

export class BroadcastError extends Error {
  constructor(
    readonly code: 'INVALID' | 'DUPLICATE',
    message: string
  ) {
    super(message);
    this.name = 'BroadcastError';
  }
}

const clean = (t?: Partial<BroadcastText>): BroadcastText | undefined => {
  const title = t?.title?.trim();
  const body = t?.body?.trim();
  return title && body ? { title, body } : undefined;
};

export class BroadcastService {
  private firestore = db.getFirestore();

  /** Who would get a message, and on how many devices. */
  async preview(
    audience: Audience
  ): Promise<{ recipients: number; devices: number }> {
    const recipients = await this.recipientsOf(audience);
    return {
      recipients: recipients.length,
      devices: new Set(recipients.map(r => r.token).filter(Boolean)).size,
    };
  }

  async send(input: {
    audience: Audience;
    ru?: Partial<BroadcastText>;
    uz?: Partial<BroadcastText>;
    by?: string;
  }): Promise<BroadcastRecord> {
    const ru = clean(input.ru);
    const uz = clean(input.uz);
    if (!ru && !uz) {
      throw new BroadcastError('INVALID', 'A title and a text are required');
    }
    for (const t of [ru, uz]) {
      if (
        t &&
        (t.title.length > MAX_TITLE_LENGTH || t.body.length > MAX_BODY_LENGTH)
      ) {
        throw new BroadcastError(
          'INVALID',
          'The title or the text is too long'
        );
      }
    }
    await this.assertNotJustSent(input.audience, ru, uz);

    const recipients = await this.recipientsOf(input.audience);
    // Someone with no text in their language gets the other one.
    const textFor = (r: Recipient) =>
      (r.locale === 'ru' ? (ru ?? uz) : (uz ?? ru)) as BroadcastText;

    await this.writeInbox(recipients, textFor);

    const byText = new Map<BroadcastText, Set<string>>();
    for (const r of recipients) {
      if (!r.token) continue;
      const text = textFor(r);
      if (!byText.has(text)) byText.set(text, new Set());
      byText.get(text)!.add(r.token);
    }
    let accepted = 0;
    let rejected = 0;
    for (const [text, tokens] of byText) {
      try {
        const outcome = await notificationService.sendNotification({
          to: [...tokens],
          title: text.title,
          body: text.body,
          sound: 'default',
          priority: 'high',
          data: { notification_type: 'broadcast' },
        });
        accepted += outcome.accepted;
        rejected += outcome.rejected;
      } catch (error) {
        logger.error('Broadcast push failed:', error);
        rejected += tokens.size;
      }
    }

    const id = uuidv4();
    const createdAt = new Date();
    const devices = new Set(recipients.map(r => r.token).filter(Boolean)).size;
    await this.firestore
      .collection(COLLECTIONS.BROADCASTS)
      .doc(id)
      .set({
        id,
        audience: input.audience,
        ru: ru ?? null,
        uz: uz ?? null,
        createdAt,
        createdBy: input.by ?? null,
        recipients: recipients.length,
        devices,
        accepted,
        rejected,
      });
    logger.info('Admin broadcast sent', {
      id,
      audience: input.audience,
      recipients: recipients.length,
      accepted,
      rejected,
      by: input.by,
    });

    return {
      id,
      audience: input.audience,
      ru,
      uz,
      createdAt: createdAt.toISOString(),
      createdBy: input.by,
      recipients: recipients.length,
      devices,
      accepted,
      rejected,
    };
  }

  /** Newest first. */
  async history(limit = 20): Promise<BroadcastRecord[]> {
    const snap = await this.firestore.collection(COLLECTIONS.BROADCASTS).get();
    return snap.docs
      .map((d: any) => d.data() as Record<string, any>)
      .sort((a, b) =>
        firestoreDateToIso(b.createdAt).localeCompare(
          firestoreDateToIso(a.createdAt)
        )
      )
      .slice(0, limit)
      .map(r => ({
        id: r.id,
        audience: r.audience,
        ru: r.ru ?? undefined,
        uz: r.uz ?? undefined,
        createdAt: firestoreDateToIso(r.createdAt),
        createdBy: r.createdBy ?? undefined,
        recipients: r.recipients ?? 0,
        devices: r.devices ?? 0,
        accepted: r.accepted ?? 0,
        rejected: r.rejected ?? 0,
      }));
  }

  private async assertNotJustSent(
    audience: Audience,
    ru?: BroadcastText,
    uz?: BroadcastText
  ): Promise<void> {
    const since = Date.now() - DUPLICATE_WINDOW_MS;
    const same = (a?: BroadcastText, b?: BroadcastText) =>
      a?.title === b?.title && a?.body === b?.body;
    for (const r of await this.history(5)) {
      if (
        new Date(r.createdAt).getTime() >= since &&
        r.audience === audience &&
        same(r.ru, ru) &&
        same(r.uz, uz)
      ) {
        throw new BroadcastError(
          'DUPLICATE',
          'This message was just sent to the same people'
        );
      }
    }
  }

  private async recipientsOf(audience: Audience): Promise<Recipient[]> {
    const out: Recipient[] = [];
    const token = (v: unknown) =>
      typeof v === 'string' && Expo.isExpoPushToken(v) ? v : undefined;

    if (audience === 'barbers' || audience === 'all') {
      const snap = await this.firestore.collection(COLLECTIONS.BARBERS).get();
      for (const d of snap.docs as any[]) {
        const b = d.data();
        // No status means a barber from before moderation: approved.
        if ((b.approvalStatus ?? 'approved') !== 'approved') continue;
        out.push({
          id: d.id,
          type: 'barber',
          locale: b.locale,
          token: token(b.deviceId),
        });
      }
    }
    if (audience === 'clients' || audience === 'all') {
      const snap = await this.firestore.collection(COLLECTIONS.CLIENTS).get();
      for (const d of snap.docs as any[]) {
        const c = d.data();
        if (c.blocked === true) continue;
        out.push({
          id: d.id,
          type: 'client',
          locale: c.locale,
          token: token(c.deviceId),
        });
      }
    }
    return out;
  }

  private async writeInbox(
    recipients: Recipient[],
    textFor: (r: Recipient) => BroadcastText
  ): Promise<void> {
    const BATCH = 400;
    const createdAt = new Date();
    for (let i = 0; i < recipients.length; i += BATCH) {
      const batch = this.firestore.batch();
      for (const r of recipients.slice(i, i + BATCH)) {
        const id = uuidv4();
        const text = textFor(r);
        batch.set(
          this.firestore.collection(COLLECTIONS.NOTIFICATIONS).doc(id),
          {
            id,
            recipientId: r.id,
            recipientType: r.type,
            type: 'system',
            title: text.title,
            body: text.body,
            readAt: null,
            createdAt,
            metadata: { broadcast: true },
          }
        );
      }
      await batch.commit();
    }
  }
}

export const broadcastService = new BroadcastService();
