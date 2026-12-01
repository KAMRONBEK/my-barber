import { Request, Response, NextFunction } from 'express';
import { config } from '../config/config';
import { normalizePhone } from '../utils/phone';
import { otpService } from '../services/otpService';
import { barberService } from '../services/barberService';
import { clientService } from '../services/clientService';

type Kind = 'barber' | 'client';

/**
 * Changing the phone number of an account needs the token from
 * POST /auth/otp/verify for the NEW number, as signing up does; otherwise
 * anyone could attach a number they do not own. An unchanged number passes.
 *
 * Off until OTP_REQUIRED=true, like registration, so app builds from before
 * the code step keep working while they are replaced. Whenever it lets a
 * number through it is stored in the normalised +998… form, which the phone
 * sign-in and password reset look up.
 */
export function requirePhoneChangeVerification(kind: Kind) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.body?.phone === undefined) return next();
      const requested = normalizePhone(req.body.phone);
      // Not a phone number: the route's own validation reports it.
      if (!requested) return next();

      const id = (req as Request & { user?: { id?: string } }).user?.id;
      const current =
        kind === 'barber'
          ? await barberService.getBarberById(id ?? '')
          : await clientService.getClientById(id ?? '');
      req.body.phone = requested;
      if (current && normalizePhone(current.phone) === requested) return next();

      const owner =
        kind === 'barber'
          ? await barberService.getBarberByPhone(requested)
          : await clientService.getClientByPhone(requested);
      if (owner && owner.id !== id) {
        return res
          .status(400)
          .json({ ok: false, error: 'Phone already registered' });
      }

      if (
        config.otpRequired &&
        !otpService.isTokenFor(requested, req.body.verificationToken)
      ) {
        return res.status(400).json({
          ok: false,
          error: 'Phone number is not verified',
          code: 'PHONE_NOT_VERIFIED',
        });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
