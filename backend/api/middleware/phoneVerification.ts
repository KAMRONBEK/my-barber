import { Request, Response, NextFunction } from 'express';
import { config } from '../config/config';
import { otpService } from '../services/otpService';

/**
 * Registration needs the token from POST /auth/otp/verify for the same phone.
 * Off until OTP_REQUIRED=true, so app builds from before the code step keep
 * working while they are replaced.
 */
export function requirePhoneVerification(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!config.otpRequired) return next();
  if (otpService.isTokenFor(req.body?.phone, req.body?.verificationToken))
    return next();
  return res.status(400).json({
    ok: false,
    error: 'Phone number is not verified',
    code: 'PHONE_NOT_VERIFIED',
  });
}
