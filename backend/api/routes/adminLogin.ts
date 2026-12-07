import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { createLoginLimiter } from '../middleware/loginLimiter';
import { logger } from '../utils/logger';

const router = Router();
const loginLimiter = createLoginLimiter();

/** Compared when the login is wrong, so a wrong login takes as long as a wrong password. */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const SESSION = '12h';

/**
 * @swagger
 * /admin/login:
 *   post:
 *     summary: Sign in to the admin panel
 *     description: >
 *       Checks the login and password against the admins in ADMIN_USERS.
 *       Answers 401 for any mismatch, and also when no admin login is configured.
 *     tags: [Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, password]
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token for the /admin routes, valid for 12 hours
 *       401:
 *         description: Wrong login or password
 */
router.post(
  '/',
  loginLimiter,
  [
    body('username').isString().notEmpty(),
    body('password').isString().notEmpty(),
  ],
  async (req: Request, res: Response) => {
    if (!validationResult(req).isEmpty()) {
      res
        .status(400)
        .json({ ok: false, error: 'Login and password are required' });
      return;
    }
    try {
      const username = String(req.body.username).trim().toLowerCase();
      const user = config.adminUsers.find(
        u => u.login.toLowerCase() === username
      );
      const passwordMatches = await bcrypt.compare(
        String(req.body.password),
        user ? user.hash : DUMMY_HASH
      );

      if (!user || !passwordMatches) {
        res.status(401).json({ ok: false, error: 'Invalid login or password' });
        return;
      }

      const token = jwt.sign(
        { id: `admin:${user.login}`, username: user.login, adminSession: true },
        config.jwtSecret,
        { expiresIn: SESSION }
      );
      res.json({ ok: true, data: { token, name: user.login } });
    } catch (error) {
      logger.error('Admin login error:', error);
      res.status(500).json({ ok: false, error: 'Internal server error' });
    }
  }
);

export default router;
