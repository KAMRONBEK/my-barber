import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';

/** What the account row carries for this check. */
export type PasswordStamp = { passwordChangedAt?: string };

export const SESSION_TTL = '7d';
/** A token younger than this is not reissued: the app asks for its profile often. */
const RENEW_AFTER_S = 24 * 60 * 60;

/**
 * Keeps a person who uses the app signed in: once a day their token is
 * replaced, sent in `X-Session-Token`. A token issued before the password
 * last changed is left to run out.
 */
export function renewSession(
  req: Request,
  res: Response,
  passwordChangedAt?: string
): void {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return;
  const claims = jwt.decode(token) as jwt.JwtPayload | null;
  if (!claims?.iat) return;
  if (Date.now() / 1000 - claims.iat < RENEW_AFTER_S) return;
  if (
    passwordChangedAt &&
    claims.iat * 1000 < new Date(passwordChangedAt).getTime()
  ) {
    return;
  }
  const { id, username, type } = claims;
  res.setHeader(
    'X-Session-Token',
    jwt.sign({ id, username, type }, config.jwtSecret, {
      expiresIn: SESSION_TTL,
    })
  );
}

/** A fresh token for the caller, whose old one the new password just voided. */
export function reissueSession(res: Response, claims: object): void {
  res.setHeader(
    'X-Session-Token',
    jwt.sign(claims, config.jwtSecret, { expiresIn: SESSION_TTL })
  );
}
