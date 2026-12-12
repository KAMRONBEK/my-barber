import {
  renewSession,
  reissueSession,
  type PasswordStamp,
} from '../utils/sessionRenewal';
import { Router, Request, Response } from 'express';
import { Expo } from 'expo-server-sdk';
import { body, validationResult, query, param } from 'express-validator';
import { uploadPortfolio, uploadAvatar } from '../middleware/upload';
import { authenticateToken } from '../middleware/auth';
import { requirePhoneChangeVerification } from '../middleware/phoneChangeVerification';
import { barberService } from '../services/barberService';
import { authService } from '../services/authService';
import { logger } from '../utils/logger';
import { normalizePhone } from '../utils/phone';
import { toBarberApproval } from '../utils/barberVisibility';
import { sendBookingError } from '../utils/bookingErrors';
import { isValidBarberLocation } from '../utils/barberLocation';
import { MIN_PASSWORD_LENGTH } from '../utils/passwordPolicy';
import { bookingService } from '../services/bookingService';
import { calendarService } from '../services/calendarService';
import {
  BLOCK_MAX_MINUTES,
  isValidBlockLength,
  isValidDaysOff,
} from '../utils/bookingRules';
import { earningsService } from '../services/earningsService';
import { bookingResponseToContract } from '../utils/bookingContract';
import {
  resolveMediaRefForApi,
  resolveManyMediaRefsForApi,
} from '../services/fileStorage';

const router = Router();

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
 * /barber:
 *   get:
 *     summary: Get all barbers with pagination
 *     tags: [Barber]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *         description: Number of items per page (max 50)
 *     responses:
 *       200:
 *         description: List of barbers retrieved successfully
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
 *                     barbers:
 *                       type: array
 *                       items:
 *                         type: object
 *                     hasMore:
 *                       type: boolean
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
 * /barbers:
 *   get:
 *     summary: Get all barbers with pagination
 *     description: Same behavior as GET /barber. The barber router is mounted at both `/barber` and `/barbers`.
 *     tags: [Barber]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *         description: Number of items per page (max 50)
 *     responses:
 *       200:
 *         description: List of barbers retrieved successfully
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
 *                     barbers:
 *                       type: array
 *                       items:
 *                         type: object
 *                     hasMore:
 *                       type: boolean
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
// Get all barbers with pagination
router.get(
  '/',
  [
    query('page')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Page must be a non-negative integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const page = parseInt(req.query.page as string) || 0;
      const limit = req.query.limit
        ? parseInt(req.query.limit as string)
        : undefined;

      const result = await barberService.getAllBarbers(page, limit);

      res.json({
        ok: true,
        data: result,
      });
    } catch (error) {
      logger.error('Error getting barbers:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/getMe:
 *   get:
 *     summary: Get authenticated barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Barber profile retrieved successfully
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
 *       401:
 *         description: Unauthorized - invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied - barber account required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Barber not found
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
// Get barber profile (authenticated)
router.get('/getMe', authenticateToken, async (req: Request, res: Response) => {
  try {
    const barberId = (req as any).user.id;
    const userType = (req as any).user.type;

    if (userType !== 'barber') {
      return res.status(403).json({
        ok: false,
        error: 'Access denied. Barber account required.',
      });
    }

    const result = await barberService.getBarberWithServices(barberId);

    if (!result) {
      return res.status(404).json({
        ok: false,
        error: 'Barber not found',
      });
    }

    const stored = await barberService.getBarberById(barberId);
    renewSession(req, res, (stored as PasswordStamp | null)?.passwordChangedAt);

    const { barber, services } = result;
    const { approvalStatus, approvalMessage, ...rest } = barber;

    res.json({
      ok: true,
      data: {
        barber: {
          ...rest,
          ...toBarberApproval({ approvalStatus, approvalMessage }),
        },
        services,
      },
    });
  } catch (error) {
    logger.error('Error getting barber profile:', error);
    res.status(500).json({
      ok: false,
      error: 'Internal server error',
    });
  }
});

/**
 * @swagger
 * /barber/update:
 *   put:
 *     summary: Update barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *                 example: John
 *               lastName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *                 example: Doe
 *               phone:
 *                 type: string
 *                 example: +998901234567
 *               location:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *                 example: Tashkent, Uzbekistan
 *               birthDate:
 *                 type: string
 *                 format: date
 *                 example: 1990-01-15
 *               workingHours:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *                 example: 9:00 AM - 6:00 PM
 *               daysOff:
 *                 type: array
 *                 maxItems: 6
 *                 items:
 *                   type: integer
 *                   minimum: 0
 *                   maximum: 6
 *                 description: >
 *                   Weekdays the barber does not work (0 is Sunday). Refused with
 *                   409 DAYS_OFF_HAVE_BOOKINGS while visits or requests are on a
 *                   day that is newly a day off.
 *               experienceYears:
 *                 type: integer
 *                 minimum: 0
 *                 maximum: 80
 *                 example: 8
 *               title:
 *                 type: string
 *                 maxLength: 100
 *                 example: Senior Barber
 *               bio:
 *                 type: string
 *                 maxLength: 500
 *                 example: Eight years specializing in fades and beard shaping.
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Update barber profile
router.put(
  '/update',
  [
    authenticateToken,
    body('firstName')
      .optional()
      .isLength({ min: 1, max: 50 })
      .withMessage('First name must be 1-50 characters'),
    body('lastName')
      .optional()
      .isLength({ max: 50 })
      .withMessage('Last name must be at most 50 characters'),
    // Same formats as sign-up accepts.
    body('phone')
      .optional()
      .custom(value => normalizePhone(value) !== null)
      .withMessage('Valid phone number is required'),
    body('location')
      .optional()
      .custom(isValidBarberLocation)
      .withMessage('Location must be an address or a map point'),
    body('birthDate')
      .optional()
      .isISO8601()
      .withMessage('Valid birth date is required'),
    body('workingHours')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Working hours must be 1-100 characters'),
    body('daysOff')
      .optional()
      .custom(value => isValidDaysOff(value))
      .withMessage(
        'daysOff must be a list of different weekdays 0-6, at most six'
      ),
    body('experienceYears')
      .optional()
      .isInt({ min: 0, max: 80 })
      .withMessage('Experience years must be an integer between 0 and 80')
      .toInt(),
    // checkFalsy: true (not the plain default) so an empty string clears the
    // field instead of failing validation — unlike workingHours/location,
    // title and bio are meant to be optional flourishes a barber can unset.
    body('title')
      .optional({ checkFalsy: true })
      .isLength({ max: 100 })
      .withMessage('Title must be at most 100 characters'),
    body('bio')
      .optional({ checkFalsy: true })
      .isLength({ max: 500 })
      .withMessage('Bio must be at most 500 characters'),
  ],
  requirePhoneChangeVerification('barber'),
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      // A day off cannot be set over visits that are already agreed or asked for.
      if (Array.isArray(req.body.daysOff)) {
        const current = await barberService.getBarberById(barberId);
        const added = (req.body.daysOff as number[]).filter(
          day => !(current?.daysOff ?? []).includes(day)
        );
        const conflicts = await calendarService.findDayOffConflicts(
          barberId,
          added
        );
        if (conflicts.length > 0) {
          return res.status(409).json({
            ok: false,
            error: 'There are bookings on these days',
            code: 'DAYS_OFF_HAVE_BOOKINGS',
            conflicts: conflicts.slice(0, 20),
          });
        }
      }

      await barberService.updateBarberProfile(barberId, req.body);

      res.json({
        ok: true,
        message: 'Profile updated successfully',
      });
    } catch (error) {
      logger.error('Error updating barber profile:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/update-credentials:
 *   post:
 *     summary: Update barber login credentials
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 50
 *                 example: johndoe_barber
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 example: newpassword123
 *     responses:
 *       200:
 *         description: Credentials updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error or username already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Update credentials
router.post(
  '/update-credentials',
  [
    authenticateToken,
    body('username')
      .isLength({ min: 3, max: 50 })
      .withMessage('Username must be 3-50 characters'),
    body('password')
      .isLength({ min: MIN_PASSWORD_LENGTH })
      .withMessage(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
      ),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const result = await authService.barberUpdateCredentials(
        barberId,
        req.body.username,
        req.body.password
      );

      if (result.ok) {
        const { id, type } = (req as any).user;
        reissueSession(res, { id, type, username: req.body.username });
        res.json({
          ok: true,
          message: 'Credentials updated successfully',
        });
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      logger.error('Error updating barber credentials:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/update-avatar:
 *   put:
 *     summary: Upload or update barber avatar
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - avatar
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: Avatar image file (JPEG, PNG, or WebP)
 *     responses:
 *       200:
 *         description: Avatar uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Avatar uploaded successfully
 *                 file:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                       description: Time-limited S3 presigned GET URL for the avatar
 *       400:
 *         description: No avatar uploaded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Upload barber avatar
router.put(
  '/update-avatar',
  [authenticateToken, uploadAvatar('avatar', 'barber')],
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const uploadedFile = (req as any).uploadedFile;

      if (!uploadedFile) {
        return res.status(400).json({
          ok: false,
          error: 'No avatar uploaded',
        });
      }

      await barberService.updateBarberAvatar(barberId, uploadedFile.storageKey);

      const url = await resolveMediaRefForApi(uploadedFile.storageKey);

      res.json({
        ok: true,
        message: 'Avatar uploaded successfully',
        file: {
          url,
        },
      });
    } catch (error) {
      logger.error('Error uploading barber avatar:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/add-image:
 *   post:
 *     summary: Add portfolio images to barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - images
 *             properties:
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Portfolio images (up to 5 files, JPEG/PNG/WebP)
 *     responses:
 *       200:
 *         description: Images uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Images uploaded successfully
 *                 files:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       url:
 *                         type: string
 *                         description: Time-limited S3 presigned GET URL per image
 *       400:
 *         description: No images uploaded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Add barber portfolio image(s)
router.post(
  '/add-image',
  [authenticateToken, uploadPortfolio('images', 5, 'barber')],
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const uploadedFiles = (req as any).uploadedFiles;

      if (!uploadedFiles || uploadedFiles.length === 0) {
        return res.status(400).json({
          ok: false,
          error: 'No images uploaded',
        });
      }

      const storageKeys = uploadedFiles.map((f: any) => f.storageKey as string);
      await barberService.addBarberImages(barberId, storageKeys);

      const urls = await resolveManyMediaRefsForApi(storageKeys);

      res.json({
        ok: true,
        message: 'Images uploaded successfully',
        files: urls.map(u => ({
          url: u,
        })),
      });
    } catch (error) {
      logger.error('Error adding barber images:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/images/{index}:
 *   delete:
 *     summary: Remove a portfolio image from barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: index
 *         required: true
 *         schema:
 *           type: integer
 *         description: Position of the image in the barber's images array (as returned by GET /barber/getMe)
 *     responses:
 *       200:
 *         description: Image removed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Invalid image index
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Remove barber portfolio image
router.delete(
  '/images/:index',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const index = Number(req.params.index);
      if (!Number.isInteger(index) || index < 0) {
        return res.status(400).json({
          ok: false,
          error: 'Invalid image index',
        });
      }

      const seen =
        typeof req.body?.ref === 'string' && req.body.ref
          ? (req.body.ref as string)
          : undefined;
      await barberService.removeBarberImage(barberId, index, seen);

      res.json({
        ok: true,
        message: 'Image removed successfully',
      });
    } catch (error) {
      if ((error as Error).message === 'Image index out of range') {
        return res
          .status(400)
          .json({ ok: false, error: 'Invalid image index' });
      }
      logger.error('Error removing barber image:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/add-service:
 *   post:
 *     summary: Add service(s) to barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - type: object
 *                 required:
 *                   - name
 *                   - price
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 1
 *                     maxLength: 100
 *                     example: Haircut
 *                   price:
 *                     type: number
 *                     minimum: 0
 *                     example: 50000
 *               - type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - name
 *                     - price
 *                   properties:
 *                     name:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 100
 *                       example: Haircut
 *                     price:
 *                       type: number
 *                       minimum: 0
 *                       example: 50000
 *     responses:
 *       200:
 *         description: Services added successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Add service
router.post(
  '/add-service',
  [
    authenticateToken,
    body('*.name')
      .isLength({ min: 1, max: 100 })
      .withMessage('Service name must be 1-100 characters'),
    body('*.price')
      .isFloat({ min: 0 })
      .withMessage('Price must be a positive number'),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const services = Array.isArray(req.body) ? req.body : [req.body];

      await barberService.addBarberServices(barberId, services);

      res.json({
        ok: true,
        message: 'Services added successfully',
      });
    } catch (error) {
      logger.error('Error adding barber services:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/delete-service/{service_id}:
 *   delete:
 *     summary: Delete a service from barber profile
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: service_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Service ID to delete
 *     responses:
 *       200:
 *         description: Service deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
// Delete service
router.delete(
  '/delete-service/:service_id',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      // Soft delete: past bookings still show the service. Only the owner's.
      const removed = await barberService.softDeleteBarberService(
        (req as any).user.id,
        req.params.service_id
      );
      if (!removed) {
        return res.status(404).json({ ok: false, error: 'Service not found' });
      }

      res.json({
        ok: true,
        message: 'Service deleted successfully',
      });
    } catch (error) {
      logger.error('Error deleting barber service:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/bookings:
 *   get:
 *     summary: Get barber's bookings for optional calendar date
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter bookings by date (ISO format YYYY-MM-DD)
 *         example: 2024-01-15
 *     responses:
 *       200:
 *         description: Bookings retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     description: Booking summary row
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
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
/** Longest range the calendar may ask for in one request. */
const MAX_RANGE_DAYS = 62;

// Barber bookings list
router.get(
  '/bookings',
  [
    authenticateToken,
    query('date')
      .optional()
      .isISO8601()
      .withMessage('Date must be in ISO format (YYYY-MM-DD)'),
    query('from')
      .optional()
      .isISO8601()
      .withMessage('from must be in ISO format (YYYY-MM-DD)'),
    query('to')
      .optional()
      .isISO8601()
      .withMessage('to must be in ISO format (YYYY-MM-DD)'),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const date = req.query.date as string;
      const from = req.query.from as string | undefined;
      const to = req.query.to as string | undefined;
      if (!!from !== !!to) {
        return res
          .status(400)
          .json({ ok: false, error: 'from and to go together' });
      }
      if (from && to) {
        const days =
          (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) /
          86_400_000;
        if (!(days > 0 && days <= MAX_RANGE_DAYS)) {
          return res.status(400).json({
            ok: false,
            error: `The range must cover 1 to ${MAX_RANGE_DAYS} days`,
          });
        }
        // Repeating blocks are written ahead of time; top them up on the way.
        await calendarService.extendSeries(barberId).catch(() => {});
      }
      const bookings = await barberService.getBarberBookings(
        barberId,
        date,
        from && to ? { from, to } : undefined,
        req.query.view === 'requests'
      );

      res.json({
        ok: true,
        data: bookings,
      });
    } catch (error) {
      logger.error('Error getting barber bookings:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @openapi
 * /barber/bookings/walk-in:
 *   post:
 *     summary: Write down a client who has no account
 *     description: >
 *       Confirmed straight away and counted like any booking. The time may be in
 *       the past and outside the posted working hours.
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [timestamp, serviceIds, guestName]
 *             properties:
 *               timestamp: { type: string, format: date-time }
 *               serviceIds: { type: array, items: { type: string } }
 *               guestName: { type: string }
 *               guestPhone: { type: string }
 *               note: { type: string }
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         description: Invalid time or services
 *       409:
 *         description: The time is already taken (code SLOT_TAKEN)
 */
router.post(
  '/bookings/walk-in',
  [
    authenticateToken,
    body('timestamp').isISO8601(),
    body('serviceIds').isArray({ min: 1, max: 10 }),
    body('serviceIds.*').isString().notEmpty(),
    body('guestName').isString().trim().isLength({ min: 1, max: 80 }),
    body('guestPhone')
      .optional({ values: 'falsy' })
      .isString()
      .trim()
      .isLength({ max: 32 }),
    body('note')
      .optional({ values: 'falsy' })
      .isString()
      .trim()
      .isLength({ max: 300 }),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }
      const barberId = (req as any).user.id;
      try {
        const bookingId = await calendarService.createWalkIn(barberId, {
          timestamp: req.body.timestamp,
          serviceIds: req.body.serviceIds,
          guestName: req.body.guestName,
          guestPhone: req.body.guestPhone || undefined,
          note: req.body.note || undefined,
        });
        res.status(201).json({ ok: true, data: { bookingId } });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        throw e;
      }
    } catch (error) {
      logger.error('Error creating walk-in:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @openapi
 * /barber/time-blocks:
 *   post:
 *     summary: Block the barber's own time
 *     description: >
 *       Clients see the time as taken. A repeating block is written for the next
 *       90 days; days that already hold a booking are skipped and returned.
 *       A single block over a booking is refused with 409.
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [timestamp, durationMinutes]
 *             properties:
 *               timestamp: { type: string, format: date-time }
 *               durationMinutes: { type: integer, minimum: 30, maximum: 720, multipleOf: 30 }
 *               note: { type: string }
 *               repeat: { type: string, enum: [none, daily, weekdays, weekly] }
 *     responses:
 *       201:
 *         description: Created (some days may be skipped)
 *       409:
 *         description: Nothing could be blocked (code SLOT_TAKEN, conflict holds the booking)
 */
router.post(
  '/time-blocks',
  [
    authenticateToken,
    body('timestamp').isISO8601(),
    body('durationMinutes')
      .custom(value => isValidBlockLength(value))
      .withMessage(
        `durationMinutes must be a multiple of 30 up to ${BLOCK_MAX_MINUTES}`
      ),
    body('note')
      .optional({ values: 'falsy' })
      .isString()
      .trim()
      .isLength({ max: 80 }),
    body('repeat').optional().isIn(['none', 'daily', 'weekdays', 'weekly']),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }
      const barberId = (req as any).user.id;
      try {
        const result = await calendarService.createTimeBlocks(barberId, {
          timestamp: req.body.timestamp,
          durationMinutes: req.body.durationMinutes,
          note: req.body.note || undefined,
          repeat: req.body.repeat ?? 'none',
        });
        if (result.created === 0 && result.skipped.length > 0) {
          return res.status(409).json({
            ok: false,
            error: 'This time is already booked',
            code: 'SLOT_TAKEN',
            conflict: result.skipped[0],
          });
        }
        res.status(201).json({ ok: true, data: result });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        throw e;
      }
    } catch (error) {
      logger.error('Error creating time block:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @openapi
 * /barber/time-blocks/{blockId}:
 *   delete:
 *     summary: Free blocked time
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: blockId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: scope
 *         description: one frees this block, future also ends the repeat
 *         schema: { type: string, enum: [one, future], default: one }
 *     responses:
 *       200:
 *         description: Freed
 *       404:
 *         description: Not found
 */
router.delete(
  '/time-blocks/:blockId',
  [
    authenticateToken,
    param('blockId').notEmpty(),
    query('scope').optional().isIn(['one', 'future']),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }
      const freed = await calendarService.deleteTimeBlock(
        (req as any).user.id,
        req.params.blockId,
        (req.query.scope as 'one' | 'future' | undefined) ?? 'one'
      );
      if (!freed) {
        return res.status(404).json({ ok: false, error: 'Block not found' });
      }
      res.json({ ok: true });
    } catch (error) {
      logger.error('Error freeing time block:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.patch(
  '/bookings/:bookingId/status',
  [
    authenticateToken,
    param('bookingId').notEmpty(),
    body('status').isIn(['confirmed', 'declined']),
    body('reason').optional({ nullable: true }).isString(),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;
      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const bookingId = req.params.bookingId;
      const status = req.body.status as 'confirmed' | 'declined';
      const reason = req.body.reason === undefined ? null : req.body.reason;

      try {
        const updated = await bookingService.patchBarberBookingStatus(
          barberId,
          bookingId,
          status,
          reason
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error: 'Booking cannot be updated in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error patching booking status:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.post(
  '/bookings/:bookingId/cancel',
  [
    authenticateToken,
    param('bookingId').notEmpty(),
    body('reason').optional({ nullable: true }).isString(),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const reason = req.body.reason === undefined ? null : req.body.reason;

      try {
        const updated = await bookingService.cancelBooking(
          'barber',
          barberId,
          req.params.bookingId,
          reason
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error: 'Booking cannot be cancelled in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error cancelling booking:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.post(
  '/bookings/:bookingId/reschedule',
  [
    authenticateToken,
    param('bookingId').notEmpty(),
    body('timestamp').isISO8601(),
    body('reason').optional({ nullable: true }).isString(),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const reason = req.body.reason === undefined ? null : req.body.reason;

      try {
        const updated = await bookingService.rescheduleBooking(
          'barber',
          barberId,
          req.params.bookingId,
          req.body.timestamp,
          reason
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error: 'Booking cannot be rescheduled in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error rescheduling booking:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.post(
  '/bookings/:bookingId/no-show',
  [authenticateToken, param('bookingId').notEmpty()],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      try {
        const updated = await bookingService.markNoShow(
          barberId,
          req.params.bookingId
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error: 'Booking cannot be marked no-show in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error marking no-show:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.post(
  '/bookings/:bookingId/arrival-confirm',
  [
    authenticateToken,
    param('bookingId').notEmpty(),
    body('response').isIn(['yes', 'no']),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      try {
        const updated = await bookingService.recordArrivalResponse(
          'barber',
          barberId,
          req.params.bookingId,
          req.body.response
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error:
              'Booking cannot accept an arrival response in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error recording barber arrival response:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.get(
  '/bookings/arrival-pending',
  [authenticateToken],
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const bookings =
        await bookingService.listArrivalPendingForBarber(barberId);
      res.json({ ok: true, data: { bookings } });
    } catch (error) {
      logger.error('Error listing arrival-pending bookings:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.post(
  '/bookings/:bookingId/complete',
  [authenticateToken, param('bookingId').notEmpty()],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      try {
        const updated = await bookingService.completeBooking(
          barberId,
          req.params.bookingId
        );
        if (!updated) {
          return res
            .status(404)
            .json({ ok: false, error: 'Booking not found' });
        }
        res.json({
          ok: true,
          data: { booking: bookingResponseToContract(updated) },
        });
      } catch (e: unknown) {
        if (sendBookingError(res, e)) return;
        if ((e as Error).message === 'INVALID_STATE') {
          return res.status(409).json({
            ok: false,
            error: 'Booking cannot be completed in its current state',
          });
        }
        throw e;
      }
    } catch (error) {
      logger.error('Error completing booking:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.get(
  '/earnings',
  [
    authenticateToken,
    query('from').matches(/^\d{4}-\d{2}-\d{2}$/),
    query('to').matches(/^\d{4}-\d{2}-\d{2}$/),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const from = req.query.from as string;
      const to = req.query.to as string;

      const data = await earningsService.getBarberEarnings(barberId, from, to);
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Error getting earnings:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.get(
  '/services',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const services = await barberService.listBarberServicesContract(barberId);
      res.json({ ok: true, data: { services } });
    } catch (error) {
      logger.error('Error listing barber services:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.put(
  '/services',
  [
    authenticateToken,
    body('services').isArray({ min: 1 }),
    body('services.*.catalog_service_id').notEmpty(),
    body('services.*.name').notEmpty(),
    body('services.*.price').isFloat({ min: 0 }),
    body('services.*.duration_minutes').isInt({ min: 1 }),
    body('services.*.is_active').isBoolean(),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const services = await barberService.upsertBarberServicesLineItems(
        barberId,
        req.body.services
      );
      res.json({ ok: true, data: { services } });
    } catch (error) {
      logger.error('Error upserting barber services:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.delete(
  '/services/:serviceId',
  [authenticateToken, param('serviceId').notEmpty()],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const ok = await barberService.softDeleteBarberService(
        barberId,
        req.params.serviceId
      );
      if (!ok) {
        return res.status(404).json({ ok: false, error: 'Service not found' });
      }

      const services = await barberService.listBarberServicesContract(barberId);
      res.json({ ok: true, data: { services } });
    } catch (error) {
      logger.error('Error deleting barber service:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /barber/update-device-id:
 *   put:
 *     summary: Update device ID for push notifications
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - deviceId
 *             properties:
 *               deviceId:
 *                 type: string
 *                 minLength: 1
 *                 description: Expo push notification token
 *                 example: ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]
 *     responses:
 *       200:
 *         description: Device ID updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       422:
 *         description: Not a valid Expo push token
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
// Update device ID for notifications
router.put(
  '/update-device-id',
  [
    authenticateToken,
    body('deviceId').isLength({ min: 1 }).withMessage('Device ID is required'),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      const userType = (req as any).user.type;

      if (userType !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const deviceIdTrim = String(req.body.deviceId).trim();
      if (!Expo.isExpoPushToken(deviceIdTrim)) {
        return res.status(422).json({
          ok: false,
          error: 'Invalid Expo push token',
        });
      }

      await barberService.updateBarberDeviceId(barberId, deviceIdTrim);

      res.json({
        ok: true,
        message: 'Device ID updated successfully',
      });
    } catch (error) {
      logger.error('Error updating device ID:', error);
      res.status(500).json({
        ok: false,
        error: 'Internal server error',
      });
    }
  }
);

/**
 * @swagger
 * /barber/locale:
 *   put:
 *     summary: Sync the app's language setting — drives notification copy language
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - locale
 *             properties:
 *               locale:
 *                 type: string
 *                 enum: [uz, ru]
 *     responses:
 *       200:
 *         description: Locale stored
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied — barber account required
 *       500:
 *         description: Internal server error
 */
router.put(
  '/locale',
  [authenticateToken, body('locale').isIn(['uz', 'ru'])],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      const updated = await barberService.updateBarberLocale(
        barberId,
        req.body.locale
      );
      if (!updated) {
        return res.status(404).json({ ok: false, error: 'Barber not found' });
      }
      res.json({ ok: true, message: 'Locale updated successfully' });
    } catch (error) {
      logger.error('Error updating barber locale:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /barber/push-token:
 *   delete:
 *     summary: Clear stored Expo push token (unregister from push)
 *     tags: [Barber]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Push token cleared
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied — barber account required
 *       500:
 *         description: Internal server error
 */
router.delete(
  '/push-token',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const barberId = (req as any).user.id;
      if ((req as any).user.type !== 'barber') {
        return res.status(403).json({
          ok: false,
          error: 'Access denied. Barber account required.',
        });
      }

      await barberService.clearBarberStoredDevice(barberId);

      res.json({ ok: true, message: 'Push token cleared' });
    } catch (error) {
      logger.error('Error clearing barber push token:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

export default router;
