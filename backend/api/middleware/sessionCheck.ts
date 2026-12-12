import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthRequest } from './auth';
import { passwordChangedAt } from '../services/sessionRevocation';
import { logger } from '../utils/logger';

/**
 * Refuses a session opened before the account's password last changed, so a
 * new password also signs out whoever else was in. Runs after authMiddleware.
 */
export async function sessionCheck(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const claims = token ? (jwt.decode(token) as jwt.JwtPayload | null) : null;
    if (req.user && claims?.iat) {
      const changed = await passwordChangedAt(req.user.type, req.user.id);
      // `iat` counts whole seconds: a token issued in the same second stays.
      if (
        changed &&
        claims.iat < Math.floor(new Date(changed).getTime() / 1000)
      ) {
        res.status(401).json({ ok: false, error: 'Token expired' });
        return;
      }
    }
    next();
  } catch (error) {
    logger.error('Session check error:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}
