import { cancelUpcomingBookings } from '../services/upcomingBookings';
import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { barberService } from '../services/barberService';
import { adminService } from '../services/adminService';
import { adminReportsService, REPORT_STATUSES } from '../services/trustService';
import { notificationService } from '../services/notificationService';
import { logger } from '../utils/logger';
import type { AdminAuthRequest } from '../middleware/adminAuth';
import {
  adminDirectoryService,
  MAX_BOOKING_WINDOW_DAYS,
} from '../services/adminDirectoryService';
import {
  AUDIENCES,
  BroadcastError,
  MAX_BODY_LENGTH,
  MAX_TITLE_LENGTH,
  broadcastService,
} from '../services/broadcastService';
import { BarberApprovalStatus } from '../models/barber';

const router = Router();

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
 * /admin/barbers:
 *   get:
 *     summary: List barbers (moderation)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: approvalStatus
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, suspended]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *     responses:
 *       200:
 *         description: Paginated barbers (no passwords)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AdminBarberListResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden — not admin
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
router.get(
  '/barbers',
  [
    query('approvalStatus')
      .optional()
      .isIn(['pending', 'approved', 'rejected', 'suspended']),
    query('page').optional().isInt({ min: 0 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const approvalStatus = req.query.approvalStatus as
        | BarberApprovalStatus
        | undefined;
      const page = Number(req.query.page ?? 0);
      const limit = Number(req.query.limit ?? 20);
      const result = await barberService.listBarbersForAdmin({
        approvalStatus,
        page: Number.isFinite(page) ? page : 0,
        limit: Number.isFinite(limit) ? limit : 20,
      });
      res.json({ ok: true, data: result });
    } catch (error) {
      logger.error('Admin list barbers:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/barbers/{barberId}:
 *   get:
 *     summary: Get a single barber (admin)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: barberId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Barber profile (no password)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     barber:
 *                       $ref: '#/components/schemas/BarberResponse'
 *                     services:
 *                       type: array
 *                       items:
 *                         type: object
 *       404:
 *         description: Barber not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/barbers/:barberId',
  [param('barberId').notEmpty()],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const row = await barberService.getBarberByIdForAdmin(
        req.params.barberId
      );
      if (!row) {
        res.status(404).json({ ok: false, error: 'Barber not found' });
        return;
      }
      res.json({ ok: true, data: row });
    } catch (error) {
      logger.error('Admin get barber:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/barbers/{barberId}/approval:
 *   patch:
 *     summary: Update barber approval status
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: barberId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AdminApprovalPatchBody'
 *     responses:
 *       200:
 *         description: Updated barber profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/BarberResponse'
 *       400:
 *         description: Invalid transition or validation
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
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch(
  '/barbers/:barberId/approval',
  [
    param('barberId').notEmpty(),
    body('status').isIn(['approved', 'rejected', 'suspended']),
    body('message').optional().isString(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const before =
        (await barberService.getBarberById(req.params.barberId))
          ?.approvalStatus ?? 'approved';
      const barber = await barberService.setBarberApproval(
        req.params.barberId,
        {
          status: req.body.status,
          message: req.body.message,
          decidedBy: (req as AdminAuthRequest).adminAuth?.subjectId,
        }
      );
      // A barber who may no longer work cannot keep the visits people booked.
      // Run on every save, so a half-finished earlier run is completed.
      if (req.body.status !== 'approved') {
        await cancelUpcomingBookings(
          'barber',
          req.params.barberId,
          'barber_unavailable'
        );
      }
      // Awaited: the function may be frozen as soon as the response is sent.
      // Saving the same status again only edits the note; nobody is told twice.
      if (before !== req.body.status) {
        await notificationService.notifyBarberApprovalDecision(
          req.params.barberId,
          req.body.status,
          req.body.message
        );
      }
      res.json({ ok: true, data: barber });
    } catch (error) {
      const err = error as Error & { statusCode?: number };
      if (err.statusCode === 404) {
        res.status(404).json({ ok: false, error: err.message });
        return;
      }
      if (err.statusCode === 400) {
        res.status(400).json({ ok: false, error: err.message });
        return;
      }
      logger.error('Admin set approval:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/content/banner:
 *   get:
 *     summary: Get CMS banner doc
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Banner config (or empty defaults)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/CmsBannerDoc'
 *   put:
 *     summary: Upsert CMS banner doc
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CmsBannerDocInput'
 *     responses:
 *       200:
 *         description: Saved banner
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/CmsBannerDoc'
 */
router.get('/content/banner', async (_req: Request, res: Response) => {
  try {
    const data = await adminService.getCmsBanner();
    res.json({ ok: true, data: data ?? {} });
  } catch (error) {
    logger.error('Admin get banner:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

router.put(
  '/content/banner',
  [
    body('title').optional().isString(),
    body('body').optional().isString(),
    body('imageRef').optional().isString(),
    body('active').optional().isBoolean(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await adminService.setCmsBanner(req.body);
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin put banner:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/stats/summary:
 *   get:
 *     summary: Aggregated stats (barbers by approval, recent bookings)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Summary counts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/AdminStatsSummary'
 */
router.get('/stats/summary', async (_req: Request, res: Response) => {
  try {
    const data = await adminService.getAdminStatsSummary();
    res.json({ ok: true, data });
  } catch (error) {
    logger.error('Admin stats summary:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /admin/reports:
 *   get:
 *     summary: List user reports (newest first)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [submitted, in_review, resolved, dismissed]
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 0, default: 0 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *     responses:
 *       200:
 *         description: Paginated reports with reporter and target names
 */
router.get(
  '/reports',
  [
    query('status')
      .optional()
      .isIn([...REPORT_STATUSES]),
    query('page').optional().isInt({ min: 0 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await adminReportsService.list({
        status: req.query.status as
          | (typeof REPORT_STATUSES)[number]
          | undefined,
        page: (req.query.page as unknown as number) ?? 0,
        limit: (req.query.limit as unknown as number) ?? 20,
      });
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin list reports:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/reports/{reportId}:
 *   patch:
 *     summary: Move a report to a new status, with an optional note
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: The updated report
 *       404:
 *         description: Report not found
 */
router.patch(
  '/reports/:reportId',
  [
    param('reportId').notEmpty(),
    body('status').isIn([...REPORT_STATUSES]),
    body('note').optional().isString().isLength({ max: 1000 }),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await adminReportsService.update(req.params.reportId, {
        status: req.body.status,
        note: req.body.note,
        handledBy: (req as AdminAuthRequest).adminAuth?.subjectId,
      });
      res.json({ ok: true, data });
    } catch (error) {
      const err = error as Error & { statusCode?: number };
      if (err.statusCode === 404) {
        res.status(404).json({ ok: false, error: err.message });
        return;
      }
      logger.error('Admin update report:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/clients:
 *   get:
 *     summary: List clients, newest first; `q` matches name, phone or username
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated clients with their booking counts
 */
router.get(
  '/clients',
  [
    query('q').optional().isString().isLength({ max: 100 }),
    query('page').optional().isInt({ min: 0 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await adminDirectoryService.listClients({
        q: req.query.q as string | undefined,
        page: (req.query.page as unknown as number) ?? 0,
        limit: (req.query.limit as unknown as number) ?? 20,
      });
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin list clients:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/clients/{clientId}:
 *   get:
 *     summary: One client with their latest bookings
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Client and up to 20 latest bookings
 *       404:
 *         description: Client not found
 *   delete:
 *     summary: Delete a client account for good (same cleanup as the app's delete account)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Deleted
 *       404:
 *         description: Client not found
 */
router.get(
  '/clients/:clientId',
  [param('clientId').notEmpty()],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await adminDirectoryService.getClient(req.params.clientId);
      if (!data) {
        res.status(404).json({ ok: false, error: 'Client not found' });
        return;
      }
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin get client:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/clients/{clientId}/block:
 *   patch:
 *     summary: Block or unblock a client (a blocked client cannot sign in or book)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [blocked]
 *             properties:
 *               blocked: { type: boolean }
 *     responses:
 *       200:
 *         description: The new state
 *       404:
 *         description: Client not found
 */
router.patch(
  '/clients/:clientId/block',
  [param('clientId').notEmpty(), body('blocked').isBoolean()],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const by = (req as AdminAuthRequest).adminAuth?.subjectId;
      const found = await adminDirectoryService.setClientBlocked(
        req.params.clientId,
        req.body.blocked,
        by
      );
      if (!found) {
        res.status(404).json({ ok: false, error: 'Client not found' });
        return;
      }
      logger.info('Admin changed client block', {
        clientId: req.params.clientId,
        blocked: req.body.blocked,
        by,
      });
      res.json({ ok: true, data: { blocked: req.body.blocked } });
    } catch (error) {
      logger.error('Admin block client:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

router.delete(
  '/clients/:clientId',
  [param('clientId').notEmpty()],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const deleted = await adminDirectoryService.deleteClient(
        req.params.clientId
      );
      if (!deleted) {
        res.status(404).json({ ok: false, error: 'Client not found' });
        return;
      }
      logger.info('Admin deleted client account', {
        clientId: req.params.clientId,
        by: (req as AdminAuthRequest).adminAuth?.subjectId,
      });
      res.json({ ok: true, data: { deleted: true } });
    } catch (error) {
      logger.error('Admin delete client:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/bookings:
 *   get:
 *     summary: Bookings in a date window (at most 92 days), newest first
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         required: true
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         required: true
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *       - in: query
 *         name: barberId
 *         schema: { type: string }
 *       - in: query
 *         name: clientId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated bookings with barber and client names
 */
router.get(
  '/bookings',
  [
    query('from').isISO8601(),
    query('to').isISO8601(),
    query('status')
      .optional()
      .isIn([
        'pending_confirmation',
        'confirmed',
        'declined',
        'cancelled',
        'rescheduled',
        'completed',
        'no_show',
      ]),
    query('barberId').optional().isString(),
    query('clientId').optional().isString(),
    query('page').optional().isInt({ min: 0 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    const from = new Date(req.query.from as string);
    const to = new Date(req.query.to as string);
    if (
      to.getTime() < from.getTime() ||
      to.getTime() - from.getTime() > MAX_BOOKING_WINDOW_DAYS * 86_400_000
    ) {
      res.status(400).json({
        ok: false,
        error: `The period must be positive and at most ${MAX_BOOKING_WINDOW_DAYS} days`,
      });
      return;
    }
    try {
      const data = await adminDirectoryService.listBookings({
        from: from.toISOString(),
        to: to.toISOString(),
        status: req.query.status as never,
        barberId: req.query.barberId as string | undefined,
        clientId: req.query.clientId as string | undefined,
        page: (req.query.page as unknown as number) ?? 0,
        limit: (req.query.limit as unknown as number) ?? 20,
      });
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin list bookings:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/broadcasts/audience:
 *   get:
 *     summary: How many people and devices a broadcast would reach
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: audience
 *         required: true
 *         schema: { type: string, enum: [barbers, clients, all] }
 *     responses:
 *       200:
 *         description: Recipients and devices with a push token
 */
router.get(
  '/broadcasts/audience',
  [query('audience').isIn(AUDIENCES)],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await broadcastService.preview(req.query.audience as never);
      res.json({ ok: true, data });
    } catch (error) {
      logger.error('Admin broadcast audience:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

/**
 * @swagger
 * /admin/broadcasts:
 *   get:
 *     summary: Latest broadcasts, newest first
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Up to 20 broadcasts with how many people and devices they reached
 *   post:
 *     summary: Send a message to barbers, clients or everyone
 *     description: A notification inbox row for each person and a push to each device. Text in Russian, Uzbek or both; a person without text in their language gets the other one.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [audience]
 *             properties:
 *               audience: { type: string, enum: [barbers, clients, all] }
 *               ru: { type: object, properties: { title: { type: string }, body: { type: string } } }
 *               uz: { type: object, properties: { title: { type: string }, body: { type: string } } }
 *     responses:
 *       201:
 *         description: The sent broadcast
 *       400:
 *         description: No text, or it is too long
 *       409:
 *         description: The same message was just sent to the same people
 */
router.get('/broadcasts', async (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: await broadcastService.history() });
  } catch (error) {
    logger.error('Admin broadcast history:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

router.post(
  '/broadcasts',
  [
    body('audience').isIn(AUDIENCES),
    body(['ru', 'uz']).optional({ nullable: true }).isObject(),
    body(['ru.title', 'uz.title'])
      .optional({ nullable: true })
      .isString()
      .isLength({ max: MAX_TITLE_LENGTH }),
    body(['ru.body', 'uz.body'])
      .optional({ nullable: true })
      .isString()
      .isLength({ max: MAX_BODY_LENGTH }),
  ],
  async (req: Request, res: Response) => {
    if (handleValidationErrors(req, res)) return;
    try {
      const data = await broadcastService.send({
        audience: req.body.audience,
        ru: req.body.ru ?? undefined,
        uz: req.body.uz ?? undefined,
        by: (req as AdminAuthRequest).adminAuth?.subjectId,
      });
      res.status(201).json({ ok: true, data });
    } catch (error) {
      if (error instanceof BroadcastError) {
        res
          .status(error.code === 'DUPLICATE' ? 409 : 400)
          .json({ ok: false, error: error.message });
        return;
      }
      logger.error('Admin broadcast send:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

export default router;
