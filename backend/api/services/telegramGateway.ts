import { config } from '../config/config';

/**
 * Thin client for the Telegram Gateway API (https://core.telegram.org/gateway/api).
 * Codes arrive in the person's Telegram instead of an SMS.
 */

const BASE_URL = 'https://gatewayapi.telegram.org';
const TIMEOUT_MS = 8000;

/** The Gateway answered `ok: false` (or could not be reached). */
export class GatewayError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = 'GatewayError';
  }
}

interface RequestStatus {
  request_id: string;
  verification_status?: { status: string };
}

async function call(
  method: string,
  params: Record<string, unknown>
): Promise<RequestStatus> {
  const token = config.telegramGatewayToken;
  if (!token) throw new GatewayError('NOT_CONFIGURED');
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/${method}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GatewayError('NETWORK');
  }
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    result?: RequestStatus;
    error?: unknown;
  } | null;
  if (!body?.ok || !body.result) {
    throw new GatewayError(
      typeof body?.error === 'string' ? body.error : `HTTP_${res.status}`
    );
  }
  return body.result;
}

export const telegramGateway = {
  /** Costs nothing when the number has no Telegram; the id makes the send free. */
  checkSendAbility(phone: string): Promise<RequestStatus> {
    return call('checkSendAbility', { phone_number: phone });
  },

  sendCode(
    phone: string,
    requestId: string,
    opts: { codeLength: number; ttlSeconds: number }
  ): Promise<RequestStatus> {
    return call('sendVerificationMessage', {
      phone_number: phone,
      request_id: requestId,
      code_length: opts.codeLength,
      ttl: opts.ttlSeconds,
    });
  },

  async isCodeValid(requestId: string, code: string): Promise<boolean> {
    const status = await call('checkVerificationStatus', {
      request_id: requestId,
      code,
    });
    return status.verification_status?.status === 'code_valid';
  },
};
