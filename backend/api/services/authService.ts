import { SESSION_TTL } from '../utils/sessionRenewal';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { accountDeletionService } from './accountDeletionService';
import { logger } from '../utils/logger';
import { barberService } from './barberService';
import { clientService } from './clientService';
import { USERNAME_TAKEN } from './usernameRegistry';
import { normalizePhone } from '../utils/phone';
import {
  BarberCreateRequest,
  BarberLoginRequest,
  BarberResponse,
} from '../models/barber';
import {
  ClientCreateRequest,
  ClientLoginRequest,
  ClientRegisterRequest,
  ClientResponse,
} from '../models/client';

export interface AuthResponse {
  ok: boolean;
  token?: string;
  barber?: BarberResponse;
  client?: ClientResponse;
  services?: any[];
  error?: string;
}

export interface TokenPayload {
  id: string;
  username: string;
  type: 'barber' | 'client';
}

export class AuthServiceClass {
  private generateToken(payload: TokenPayload): string {
    return jwt.sign(payload, config.jwtSecret, { expiresIn: SESSION_TTL });
  }

  async barberRegister(barberData: BarberCreateRequest): Promise<AuthResponse> {
    try {
      // Check if username already exists
      const existingBarber = await barberService.getBarberByUsername(
        barberData.username
      );
      if (existingBarber) {
        return {
          ok: false,
          error: 'Username already exists',
        };
      }

      // One form for every number, and one barber per number: sign-in and
      // password reset find the account by it.
      const phone = normalizePhone(barberData.phone) ?? barberData.phone;
      if (await barberService.getBarberByPhone(phone)) {
        return { ok: false, error: 'Phone already registered' };
      }
      barberData = { ...barberData, phone };

      // Create barber
      const barberId = await barberService.createBarber(barberData);

      // Generate JWT token
      const token = this.generateToken({
        id: barberId,
        username: barberData.username,
        type: 'barber',
      });

      logger.info('Barber registered successfully', { barberId });

      const barberWithServices =
        await barberService.getBarberWithServices(barberId);
      if (!barberWithServices) {
        return {
          ok: false,
          error: 'Registration failed',
        };
      }

      return {
        ok: true,
        token,
        barber: barberWithServices.barber,
        services: barberWithServices.services,
      };
    } catch (error) {
      if ((error as Error).message === USERNAME_TAKEN) {
        return { ok: false, error: 'Username already exists' };
      }
      logger.error('Error in barber registration:', error);
      return {
        ok: false,
        error: 'Registration failed',
      };
    }
  }

  async barberLogin(loginData: BarberLoginRequest): Promise<AuthResponse> {
    try {
      // The username field also accepts the barber's phone number in any
      // common format. A username is tried first, so existing logins keep working.
      let barber = await barberService.getBarberByUsername(loginData.username);
      if (!barber) {
        const phone = normalizePhone(loginData.username);
        if (phone) barber = await barberService.getBarberByPhone(phone);
      }
      if (!barber) {
        return {
          ok: false,
          error: 'Invalid credentials',
        };
      }

      // Validate password
      const isValidPassword = await barberService.validatePassword(
        loginData.password,
        barber.password!
      );
      if (!isValidPassword) {
        return {
          ok: false,
          error: 'Invalid credentials',
        };
      }

      // Get barber with services
      const barberWithServices = await barberService.getBarberWithServices(
        barber.id
      );
      if (!barberWithServices) {
        return {
          ok: false,
          error: 'Barber not found',
        };
      }

      // Generate JWT token
      const token = this.generateToken({
        id: barber.id,
        username: barber.username,
        type: 'barber',
      });

      logger.info('Barber logged in successfully', { barberId: barber.id });

      return {
        ok: true,
        token,
        barber: barberWithServices.barber,
        services: barberWithServices.services,
      };
    } catch (error) {
      logger.error('Error in barber login:', error);
      return {
        ok: false,
        error: 'Login failed',
      };
    }
  }

  /** Clients sign up with a phone number, which is also their username. */
  async clientRegister(input: ClientRegisterRequest): Promise<AuthResponse> {
    const phoneTaken = { ok: false, error: 'Phone already registered' };
    try {
      const phone = normalizePhone(input.phone);
      if (!phone) {
        return { ok: false, error: 'Valid phone number is required' };
      }
      if (await clientService.getClientByUsername(phone)) {
        return phoneTaken;
      }

      const clientData: ClientCreateRequest = {
        username: phone,
        phone,
        password: input.password,
        firstName: input.firstName.trim(),
        lastName: input.lastName?.trim() ?? '',
      };
      const clientId = await clientService.createClient(clientData);
      const created = await clientService.getClientById(clientId);
      if (!created) {
        return { ok: false, error: 'Registration failed' };
      }

      const token = this.generateToken({
        id: clientId,
        username: phone,
        type: 'client',
      });

      logger.info('Client registered successfully', { clientId });

      return {
        ok: true,
        token,
        client: await clientService.toClientResponse(created),
      };
    } catch (error) {
      if ((error as Error).message === USERNAME_TAKEN) {
        return phoneTaken;
      }
      logger.error('Error in client registration:', error);
      return {
        ok: false,
        error: 'Registration failed',
      };
    }
  }

  async clientLogin(loginData: ClientLoginRequest): Promise<AuthResponse> {
    try {
      // The username field also accepts a phone number in any common format.
      let client = await clientService.getClientByUsername(loginData.username);
      const phone = normalizePhone(loginData.username);
      if (!client && phone && phone !== loginData.username) {
        client = await clientService.getClientByUsername(phone);
      }
      if (!client) {
        return {
          ok: false,
          error: 'Invalid credentials',
        };
      }

      // Validate password
      const isValidPassword = await clientService.validatePassword(
        loginData.password,
        client.password!
      );
      if (!isValidPassword) {
        return {
          ok: false,
          error: 'Invalid credentials',
        };
      }

      // Said only after the password matched, so it does not reveal who has an account.
      if (client.blocked) {
        return { ok: false, error: 'Account blocked' };
      }

      // Convert to client response
      const clientResponse = await clientService.toClientResponse(client);

      // Generate JWT token
      const token = this.generateToken({
        id: client.id,
        username: client.username,
        type: 'client',
      });

      logger.info('Client logged in successfully', { clientId: client.id });

      return {
        ok: true,
        token,
        client: clientResponse,
      };
    } catch (error) {
      logger.error('Error in client login:', error);
      return {
        ok: false,
        error: 'Login failed',
      };
    }
  }

  async barberUpdateCredentials(
    barberId: string,
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      await barberService.updateBarberCredentials(barberId, username, password);

      logger.info('Barber credentials updated successfully', { barberId });

      return { ok: true };
    } catch (error) {
      if ((error as Error).message === USERNAME_TAKEN) {
        return { ok: false, error: 'Username already exists' };
      }
      logger.error('Error updating barber credentials:', error);
      return {
        ok: false,
        error: 'Failed to update credentials',
      };
    }
  }

  async clientUpdateCredentials(
    clientId: string,
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      await clientService.updateClientCredentials(clientId, username, password);

      logger.info('Client credentials updated successfully', { clientId });

      return { ok: true };
    } catch (error) {
      if ((error as Error).message === USERNAME_TAKEN) {
        return { ok: false, error: 'Username already exists' };
      }
      logger.error('Error updating client credentials:', error);
      return {
        ok: false,
        error: 'Failed to update credentials',
      };
    }
  }

  /** Deletes the signed-in person's account after they confirm the password. */
  async deleteAccount(
    kind: 'client' | 'barber',
    id: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const user =
        kind === 'client'
          ? await clientService.getClientById(id)
          : await barberService.getBarberById(id);
      if (!user) return { ok: true };

      const matches =
        !!user.password &&
        (await (kind === 'client'
          ? clientService.validatePassword(password, user.password)
          : barberService.validatePassword(password, user.password)));
      if (!matches) return { ok: false, error: 'Invalid credentials' };

      await accountDeletionService.deleteAccount(kind, id);
      return { ok: true };
    } catch (error) {
      logger.error('Error deleting account:', error);
      return { ok: false, error: 'Failed to delete account' };
    }
  }

  /** Sets a new password for the account that owns this phone number. */
  async resetPassword(
    kind: 'client' | 'barber',
    phone: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      if (kind === 'client') {
        const client = await clientService.getClientByPhone(phone);
        if (!client) return { ok: false, error: 'Account not found' };
        await clientService.updateClientCredentials(
          client.id,
          client.username,
          newPassword
        );
      } else {
        const barber = await barberService.getBarberByPhone(phone);
        if (!barber) return { ok: false, error: 'Account not found' };
        await barberService.updateBarberCredentials(
          barber.id,
          barber.username,
          newPassword
        );
      }
      logger.info('Password reset', { kind });
      return { ok: true };
    } catch (error) {
      logger.error('Error resetting password:', error);
      return { ok: false, error: 'Failed to reset password' };
    }
  }

  verifyToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as TokenPayload;
      return decoded;
    } catch (error) {
      logger.error('Error verifying token:', error);
      return null;
    }
  }
}

export const authService = new AuthServiceClass();
