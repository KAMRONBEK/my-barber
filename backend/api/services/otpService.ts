import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { normalizePhone } from '../utils/phone';

/**
 * One-time codes that prove a phone number belongs to the person signing up.
 *
 * Until a real SMS service is connected the provider is a mock: no message is
 * sent and the code is the same for every number (`OTP_MOCK_CODE`, default
 * 000000). Swapping in a real provider means changing `sendCode` and
 * `isCodeValid` only; the token that proves the check stays as it is.
 */

const TOKEN_TTL = '15m';

interface OtpClaims {
  purpose: 'phone-verification';
  phone: string;
}

export type SendResult =
  | { ok: true; phone: string; mock: boolean }
  | { ok: false; error: string };

export class OtpServiceClass {
  async sendCode(rawPhone: unknown): Promise<SendResult> {
    const phone = normalizePhone(rawPhone);
    if (!phone) return { ok: false, error: 'Valid phone number is required' };
    // Mock provider: nothing to send.
    return { ok: true, phone, mock: true };
  }

  /** Whether a code is enough to reset a password right now. */
  canResetPassword(): boolean {
    // Only the mock provider exists so far.
    return config.otpMockReset;
  }

  isCodeValid(_phone: string, code: unknown): boolean {
    return typeof code === 'string' && code === config.otpMockCode;
  }

  /** Checks the code and, when right, returns a token that vouches for the phone. */
  verifyCode(
    rawPhone: unknown,
    code: unknown
  ): { ok: true; token: string } | { ok: false } {
    const phone = normalizePhone(rawPhone);
    if (!phone || !this.isCodeValid(phone, code)) return { ok: false };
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
