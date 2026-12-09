import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { COLLECTIONS, db } from '../config/database';
import { normalizePhone } from '../utils/phone';
import { logger } from '../utils/logger';
import { GatewayError, telegramGateway } from './telegramGateway';

/**
 * One-time codes that prove a phone number belongs to the person signing up.
 *
 * With `TELEGRAM_GATEWAY_TOKEN` set the code is sent to the phone's Telegram
 * through the Telegram Gateway; a number without Telegram is refused with
 * NO_TELEGRAM so the app can ask for a number that has it. Without the token the
 * provider is a mock: nothing is sent and the code is the same for every number
 * (`OTP_MOCK_CODE`, default 000000). Either way the token that proves the check
 * is the same.
 */

const TOKEN_TTL = '15m';
const CODE_LENGTH = 6;
const CODE_TTL_SECONDS = 300;
/** Every send costs money, so a phone can ask again only after this wait... */
const RESEND_COOLDOWN_MS = 30_000;
/** ...and only this many times an hour. */
const MAX_SENDS_PER_HOUR = 5;
const HOUR_MS = 3_600_000;
/** Gateway answers that mean the number cannot get a Telegram code. */
const NO_TELEGRAM_REASONS = new Set([
  'PHONE_NUMBER_NOT_OCCUPIED',
  'PHONE_NUMBER_INVALID',
]);

interface OtpClaims {
  purpose: 'phone-verification';
  phone: string;
}

export type SendResult =
  | { ok: true; phone: string; mock: boolean }
  | {
      ok: false;
      error: string;
      code?: 'NO_TELEGRAM' | 'OTP_TOO_SOON' | 'OTP_UNAVAILABLE';
    };

interface OtpRequestDoc {
  requestId: string | null;
  /** Send times (ms) within the last hour. */
  sends: number[];
}

const requestDoc = (phone: string) =>
  db
    .getFirestore()
    .collection(COLLECTIONS.OTP_REQUESTS)
    .doc(phone.replace('+', ''));

export class OtpServiceClass {
  /** True when codes go through Telegram instead of the mock. */
  usesTelegram(): boolean {
    return Boolean(config.telegramGatewayToken);
  }

  async sendCode(rawPhone: unknown): Promise<SendResult> {
    const phone = normalizePhone(rawPhone);
    if (!phone) return { ok: false, error: 'Valid phone number is required' };
    if (!this.usesTelegram()) return { ok: true, phone, mock: true };
    return this.sendViaTelegram(phone);
  }

  private async sendViaTelegram(phone: string): Promise<SendResult> {
    const ref = requestDoc(phone);
    const now = Date.now();
    const snap = await ref.get();
    const saved = snap.exists ? (snap.data() as Partial<OtpRequestDoc>) : {};
    const sends = (saved.sends ?? []).filter(t => now - t < HOUR_MS);
    const last = sends[sends.length - 1];
    if (
      sends.length >= MAX_SENDS_PER_HOUR ||
      (last !== undefined && now - last < RESEND_COOLDOWN_MS)
    ) {
      return { ok: false, error: 'Too many requests', code: 'OTP_TOO_SOON' };
    }

    try {
      const ability = await telegramGateway.checkSendAbility(phone);
      await telegramGateway.sendCode(phone, ability.request_id, {
        codeLength: CODE_LENGTH,
        ttlSeconds: CODE_TTL_SECONDS,
      });
      await ref.set({
        requestId: ability.request_id,
        sends: [...sends, now],
      } satisfies OtpRequestDoc);
      return { ok: true, phone, mock: false };
    } catch (error) {
      if (
        error instanceof GatewayError &&
        NO_TELEGRAM_REASONS.has(error.reason)
      ) {
        return {
          ok: false,
          error: 'This number has no Telegram',
          code: 'NO_TELEGRAM',
        };
      }
      logger.error('Telegram Gateway send failed:', error);
      return {
        ok: false,
        error: 'Code service unavailable',
        code: 'OTP_UNAVAILABLE',
      };
    }
  }

  /** Whether a code is enough to reset a password right now. */
  canResetPassword(): boolean {
    // A Telegram code proves the phone; the mock code does not.
    return this.usesTelegram() || config.otpMockReset;
  }

  async isCodeValid(phone: string, code: unknown): Promise<boolean> {
    if (typeof code !== 'string') return false;
    if (!this.usesTelegram()) return code === config.otpMockCode;
    const ref = requestDoc(phone);
    const snap = await ref.get();
    const requestId = snap.exists
      ? (snap.data() as Partial<OtpRequestDoc>).requestId
      : null;
    if (!requestId) return false;
    try {
      const valid = await telegramGateway.isCodeValid(requestId, code);
      // One code, one use.
      if (valid) await ref.set({ requestId: null }, { merge: true });
      return valid;
    } catch (error) {
      logger.error('Telegram Gateway check failed:', error);
      return false;
    }
  }

  /** Checks the code and, when right, returns a token that vouches for the phone. */
  async verifyCode(
    rawPhone: unknown,
    code: unknown
  ): Promise<{ ok: true; token: string } | { ok: false }> {
    const phone = normalizePhone(rawPhone);
    if (!phone || !(await this.isCodeValid(phone, code))) return { ok: false };
    const claims: OtpClaims = { purpose: 'phone-verification', phone };
    return {
      ok: true,
      token: jwt.sign(claims, config.jwtSecret, { expiresIn: TOKEN_TTL }),
    };
  }

  /** True when the token was issued for exactly this phone number. */
  isTokenFor(rawPhone: unknown, token: unknown): boolean {
    const phone = normalizePhone(rawPhone);
    if (!phone || typeof token !== 'string') return false;
    try {
      const claims = jwt.verify(token, config.jwtSecret) as Partial<OtpClaims>;
      return claims.purpose === 'phone-verification' && claims.phone === phone;
    } catch {
      return false;
    }
  }
}

export const otpService = new OtpServiceClass();
