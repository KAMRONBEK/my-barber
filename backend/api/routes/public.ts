import { barberService } from '../services/barberService';
import { Router, Request, Response } from 'express';
import { query, param, validationResult } from 'express-validator';
import { SERVICE_CATALOG_DEFAULT } from '../services/catalog';
import { reviewService } from '../services/reviewService';

const withoutPhone = <T extends { phone?: unknown }>({
  phone: _phone,
  ...barber
}: T) => barber;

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

router.get('/services/catalog', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    data: {
      services: SERVICE_CATALOG_DEFAULT.map(s => ({
        id: s.id,
        name: s.name,
        default_duration_minutes: s.default_duration_minutes,
      })),
    },
  });
});

router.get(
  '/barbers/:barberId/reviews',
  [
    param('barberId').notEmpty(),
    query('cursor').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const barberId = req.params.barberId;
      const cursor = (req.query.cursor as string) || undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 20;

      const result = await reviewService.listReviewsForBarber(
        barberId,
        cursor,
        limit
      );

      res.json({
        ok: true,
        data: {
          items: result.items,
          next_cursor: result.next_cursor,
        },
      });
    } catch (error) {
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

// Barbers for someone without an account. No phone numbers: a number is all it
// takes to target that account, so only signed-in clients see it.
router.get('/public/barbers', async (req: Request, res: Response) => {
  try {
    const page = Math.max(parseInt(String(req.query.page), 10) || 0, 0);
    const limit = Math.min(parseInt(String(req.query.limit), 10) || 50, 50);
    const { barbers } = await barberService.getAllBarbers(page, limit);
    res.json({ ok: true, data: barbers.map(withoutPhone) });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

router.get('/public/barbers/:id', async (req: Request, res: Response) => {
  try {
    const barber = await barberService.getPublicBarber(req.params.id);
    if (!barber) {
      return res.status(404).json({ ok: false, error: 'Barber not found' });
    }
    res.json({ ok: true, data: withoutPhone(barber) });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

export default router;
