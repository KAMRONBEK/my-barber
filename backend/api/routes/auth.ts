import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { authService } from '../services/authService';
import { logger } from '../utils/logger';
import { toBarberApproval } from '../utils/barberVisibility';

import { normalizePhone } from '../utils/phone';
import { isValidBarberLocation } from '../utils/barberLocation';
import { authenticateToken } from '../middleware/auth';
import { createLoginLimiter } from '../middleware/loginLimiter';
import { requirePhoneVerification } from '../middleware/phoneVerification';
import { otpService } from '../services/otpService';
import { MIN_PASSWORD_LENGTH } from '../utils/passwordPolicy';

const router = Router();

// Auth routes will be implemented here
// These will handle login/register for both barbers and clients

const loginLimiter = createLoginLimiter();

// Validation rules
const barberRegisterValidation = [
  body('username')
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be 3-50 characters'),
  body('password')
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  body('firstName')
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required'),
  body('lastName')
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required'),
  body('phone')
    .isMobilePhone('any')
    .withMessage('Valid phone number is required'),
  body('location')
    .custom(isValidBarberLocation)
    .withMessage('Location is required'),
  body('birthDate').isISO8601().withMessage('Valid birth date is required'),
  body('workingHours')
    .isLength({ min: 1, max: 100 })
    .withMessage('Working hours are required'),
];

const barberLoginValidation = [
  body('username').notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

const clientRegisterValidation = [
  body('password')
    .isString()
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  body('firstName')
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required'),
  body('lastName')
    .optional()
    .isString()
    .isLength({ max: 50 })
    .withMessage('Last name must be at most 50 characters'),
  body('phone')
    .custom(value => normalizePhone(value) !== null)
    .withMessage('Valid phone number is required'),
];

const clientLoginValidation = [
  body('username').notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

// Helper function to handle validation errors
const handleValidationErrors = (req: Request, res: Response): boolean => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      ok: false,
      error: 'Validation failed',
      details: errors.array(),
    });
    return true;
  }
  return false;
};

/**
 * @swagger
 * /auth/barber/register:
 *   post:
 *     summary: Register a new barber
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BarberRegisterRequest'
 *     responses:
 *       201:
 *         description: Barber registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BarberRegisterResponse'
 *       400:
 *         description: Validation error or user already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/barber/register',
  barberRegisterValidation,
  requirePhoneVerification,
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const result = await authService.barberRegister(req.body);

      if (result.ok) {
        const b = result.barber!;
        const { approvalStatus, approvalMessage, ...rest } = b;
        res.status(201).json({
          ok: true,
          data: {
            token: result.token,
            barber: {
              ...rest,
              ...toBarberApproval({ approvalStatus, approvalMessage }),
            },
            services: result.services ?? [],
          },
        });
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      logger.error('Barber registration error:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /auth/barber/login:
 *   post:
 *     summary: Login as a barber
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     barber:
 *                       type: object
 *                       description: Barber profile information
 *                     services:
 *                       type: array
 *                       description: Barber's services
 *                       items:
 *                         type: object
 *                     token:
 *                       type: string
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/barber/login',
  loginLimiter,
  barberLoginValidation,
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const result = await authService.barberLogin(req.body);

      if (result.ok) {
        const b = result.barber!;
        const { approvalStatus, approvalMessage, ...rest } = b;
        res.json({
          ok: true,
          data: {
            token: result.token,
            barber: {
              ...rest,
              ...toBarberApproval({ approvalStatus, approvalMessage }),
            },
            services: result.services,
          },
        });
      } else {
        res.status(401).json(result);
      }
    } catch (error) {
      logger.error('Barber login error:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /auth/client/register:
 *   post:
 *     summary: Register a new client
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: Client registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 token:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *       400:
 *         description: Validation error or user already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/client/register',
  clientRegisterValidation,
  requirePhoneVerification,
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const result = await authService.clientRegister(req.body);

      if (result.ok) {
        res.status(201).json({
          ok: true,
          success: true,
          token: result.token,
          data: { client: result.client, token: result.token },
        });
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      logger.error('Client registration error:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /auth/client/login:
 *   post:
 *     summary: Login as a client
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     client:
 *                       type: object
 *                       description: Client profile information
 *                     token:
 *                       type: string
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/client/login',
  loginLimiter,
  clientLoginValidation,
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const result = await authService.clientLogin(req.body);

      if (result.ok) {
        res.json({
          ok: true,
          data: {
            client: result.client,
            token: result.token,
          },
        });
      } else {
        res.status(result.error === 'Account blocked' ? 403 : 401).json(result);
      }
    } catch (error) {
      logger.error('Client login error:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /auth/otp/send:
 *   post:
 *     summary: Send a one-time code to a phone number
 *     description: >
 *       With TELEGRAM_GATEWAY_TOKEN set the code goes to the phone's Telegram;
 *       a number without Telegram answers 422 NO_TELEGRAM. Without the token it
 *       is a mock: nothing is sent and every phone gets OTP_MOCK_CODE.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone]
 *             properties:
 *               phone:
 *                 type: string
 *     responses:
 *       200:
 *         description: Code sent
 *       400:
 *         description: Invalid phone number
 *       422:
 *         description: The number has no Telegram (NO_TELEGRAM)
 *       429:
 *         description: Asked again too soon (OTP_TOO_SOON)
 *       503:
 *         description: Code service unavailable (OTP_UNAVAILABLE)
 */
router.post(
  '/otp/send',
  [body('phone').isString().notEmpty().withMessage('Phone is required')],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    const result = await otpService.sendCode(req.body.phone);
    if (!result.ok) {
      const status =
        result.code === 'NO_TELEGRAM'
          ? 422
          : result.code === 'OTP_TOO_SOON'
            ? 429
            : result.code === 'OTP_UNAVAILABLE'
              ? 503
              : 400;
      return res.status(status).json(result);
    }
    res.json({ ok: true, data: { phone: result.phone, mock: result.mock } });
  }
);

/**
 * @swagger
 * /auth/otp/verify:
 *   post:
 *     summary: Check a one-time code
 *     description: >
 *       Returns a short-lived verificationToken to send with the
 *       registration request.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone, code]
 *             properties:
 *               phone:
 *                 type: string
 *               code:
 *                 type: string
 *     responses:
 *       200:
 *         description: Code is right
 *       401:
 *         description: Wrong code
 */
router.post(
  '/otp/verify',
  loginLimiter,
  [
    body('phone').isString().notEmpty().withMessage('Phone is required'),
    body('code')
      .isString()
      .isLength({ min: 4, max: 8 })
      .withMessage('Code is required'),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    const result = await otpService.verifyCode(req.body.phone, req.body.code);
    if (!result.ok) {
      return res
        .status(401)
        .json({ ok: false, error: 'Invalid code', code: 'INVALID_CODE' });
    }
    res.json({ ok: true, data: { verificationToken: result.token } });
  }
);

/**
 * @swagger
 * /auth/password/reset:
 *   post:
 *     summary: Set a new password after confirming the phone with a code
 *     description: >
 *       Needs the verificationToken from POST /auth/otp/verify. Answers 403
 *       RESET_UNAVAILABLE while only the mock code exists in production.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role, phone, verificationToken, newPassword]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [client, barber]
 *               phone:
 *                 type: string
 *               verificationToken:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password changed
 *       400:
 *         description: Validation error or phone not verified
 *       403:
 *         description: Reset is not available
 *       404:
 *         description: No account for this phone
 */
router.post(
  '/password/reset',
  loginLimiter,
  [
    body('role').isIn(['client', 'barber']).withMessage('Role is required'),
    body('phone').isString().notEmpty().withMessage('Phone is required'),
    body('verificationToken').isString().notEmpty(),
    body('newPassword')
      .isString()
      .isLength({ min: MIN_PASSWORD_LENGTH })
      .withMessage(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
      ),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;
      if (!otpService.canResetPassword()) {
        return res.status(403).json({
          ok: false,
          error: 'Password reset is not available',
          code: 'RESET_UNAVAILABLE',
        });
      }
      const { role, phone, verificationToken, newPassword } = req.body;
      if (!otpService.isTokenFor(phone, verificationToken)) {
        return res.status(400).json({
          ok: false,
          error: 'Phone number is not verified',
          code: 'PHONE_NOT_VERIFIED',
        });
      }
      const result = await authService.resetPassword(
        role,
        normalizePhone(phone) as string,
        newPassword
      );
      if (result.ok) return res.json({ ok: true });
      if (result.error === 'Account not found') {
        return res.status(404).json({ ...result, code: 'ACCOUNT_NOT_FOUND' });
      }
      return res.status(500).json(result);
    } catch (error) {
      logger.error('Password reset error:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /auth/delete-account:
 *   post:
 *     summary: Delete the signed-in account (client or barber)
 *     description: >
 *       Removes the profile, photos, saved barbers, notifications and reviews,
 *       and cancels upcoming bookings. Needs the password as confirmation.
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Account deleted
 *       400:
 *         description: Validation error
 *       401:
 *         description: Wrong password or missing token
 *       500:
 *         description: Internal server error
 */
router.post(
  '/delete-account',
  authenticateToken,
  loginLimiter,
  [body('password').isString().notEmpty().withMessage('Password is required')],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const user = (req as Request & { user: { id: string; type: string } })
        .user;
      const result = await authService.deleteAccount(
        user.type === 'barber' ? 'barber' : 'client',
        user.id,
        req.body.password
      );

      if (result.ok) {
        res.json({ ok: true });
      } else if (result.error === 'Invalid credentials') {
        res.status(401).json(result);
      } else {
        res.status(500).json(result);
      }
    } catch (error) {
      logger.error('Account deletion error:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

export default router;
