import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import db from '../database';
import { User } from '../types';
import { AuthRequest, authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// Register
router.post(
  '/register',
  [
    body('email').isEmail().withMessage('Érvényes email cím szükséges'),
    body('password').isLength({ min: 6 }).withMessage('A jelszó minimum 6 karakter hosszú kell legyen'),
    body('name').optional().trim()
  ],
  async (req: any, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { email, password, name } = req.body;

    try {
      // Check if user exists
      db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
        if (err) {
          res.status(500).json({ error: 'Adatbázis hiba' });
          return;
        }

        if (row) {
          res.status(409).json({ error: 'Ez az email cím már használatban van' });
          return;
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // Create user
        db.run(
          'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
          [email, passwordHash, name || null],
          function(err) {
            if (err) {
              res.status(500).json({ error: 'Felhasználó létrehozási hiba' });
              return;
            }

            const userId = this.lastID;

            // Create default preferences
            db.run(
              'INSERT INTO user_preferences (user_id) VALUES (?)',
              [userId]
            );

            // Generate token
            const secret = process.env.JWT_SECRET || 'your-secret-key';
            const token = jwt.sign(
              { userId, email },
              secret,
              { expiresIn: '7d' }
            );

            res.status(201).json({
              message: 'Sikeres regisztráció',
              token,
              user: { id: userId, email, name }
            });
          }
        );
      });
    } catch (error) {
      res.status(500).json({ error: 'Szerver hiba' });
    }
  }
);

// Login
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Érvényes email cím szükséges'),
    body('password').notEmpty().withMessage('Jelszó megadása kötelező')
  ],
  async (req: any, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { email, password } = req.body;

    try {
      db.get(
        'SELECT * FROM users WHERE email = ?',
        [email],
        async (err, user: User | undefined) => {
          if (err) {
            res.status(500).json({ error: 'Adatbázis hiba' });
            return;
          }

          if (!user) {
            res.status(401).json({ error: 'Helytelen email vagy jelszó' });
            return;
          }

          // Verify password
          const isValidPassword = await bcrypt.compare(password, user.password_hash);
          if (!isValidPassword) {
            res.status(401).json({ error: 'Helytelen email vagy jelszó' });
            return;
          }

          // Generate token
          const secret = process.env.JWT_SECRET || 'your-secret-key';
          const token = jwt.sign(
            { userId: user.id, email: user.email },
            secret,
            { expiresIn: '7d' }
          );

          res.json({
            message: 'Sikeres bejelentkezés',
            token,
            user: {
              id: user.id,
              email: user.email,
              name: user.name
            }
          });
        }
      );
    } catch (error) {
      res.status(500).json({ error: 'Szerver hiba' });
    }
  }
);

// Get current user
router.get('/me', authenticateToken, (req: AuthRequest, res: Response) => {
  db.get(
    'SELECT id, email, name, created_at FROM users WHERE id = ?',
    [req.userId],
    (err, user) => {
      if (err) {
        res.status(500).json({ error: 'Adatbázis hiba' });
        return;
      }

      if (!user) {
        res.status(404).json({ error: 'Felhasználó nem található' });
        return;
      }

      res.json({ user });
    }
  );
});

export default router;
