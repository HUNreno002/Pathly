import { Router, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { AuthRequest, authenticateToken } from '../middleware/auth.middleware';
import db from '../database';
import { SavedRoute } from '../types';

const router = Router();

// Get all saved routes
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  db.all(
    'SELECT * FROM saved_routes WHERE user_id = ? ORDER BY created_at DESC',
    [req.userId],
    (err, rows: SavedRoute[]) => {
      if (err) {
        res.status(500).json({ error: 'Adatbázis hiba' });
        return;
      }

      res.json({ routes: rows });
    }
  );
});

// Get a specific saved route
router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  db.get(
    'SELECT * FROM saved_routes WHERE id = ? AND user_id = ?',
    [req.params.id, req.userId],
    (err, row: SavedRoute) => {
      if (err) {
        res.status(500).json({ error: 'Adatbázis hiba' });
        return;
      }

      if (!row) {
        res.status(404).json({ error: 'Útvonal nem található' });
        return;
      }

      res.json({ route: row });
    }
  );
});

// Save a new route
router.post(
  '/',
  authenticateToken,
  [
    body('name').trim().notEmpty().withMessage('Név megadása kötelező'),
    body('origin_lat').isFloat().withMessage('Érvénytelen origin koordináta'),
    body('origin_lng').isFloat().withMessage('Érvénytelen origin koordináta'),
    body('destination_lat').isFloat().withMessage('Érvénytelen destination koordináta'),
    body('destination_lng').isFloat().withMessage('Érvénytelen destination koordináta'),
    body('mode').isIn(['car', 'bike', 'pedestrian', 'transit']).withMessage('Érvénytelen közlekedési mód')
  ],
  (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const {
      name,
      origin_lat,
      origin_lng,
      origin_address,
      destination_lat,
      destination_lng,
      destination_address,
      mode,
      preferences,
      route_data
    } = req.body;

    db.run(
      `INSERT INTO saved_routes 
       (user_id, name, origin_lat, origin_lng, origin_address, 
        destination_lat, destination_lng, destination_address, mode, preferences, route_data) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.userId,
        name,
        origin_lat,
        origin_lng,
        origin_address || null,
        destination_lat,
        destination_lng,
        destination_address || null,
        mode,
        preferences ? JSON.stringify(preferences) : null,
        route_data ? JSON.stringify(route_data) : null
      ],
      function(err) {
        if (err) {
          res.status(500).json({ error: 'Mentési hiba' });
          return;
        }

        res.status(201).json({
          message: 'Útvonal sikeresen mentve',
          id: this.lastID
        });
      }
    );
  }
);

// Update a saved route
router.put(
  '/:id',
  authenticateToken,
  [
    body('name').optional().trim().notEmpty().withMessage('Név nem lehet üres')
  ],
  (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { name, preferences, route_data } = req.body;
    const updates: string[] = [];
    const values: any[] = [];

    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name);
    }
    if (preferences !== undefined) {
      updates.push('preferences = ?');
      values.push(JSON.stringify(preferences));
    }
    if (route_data !== undefined) {
      updates.push('route_data = ?');
      values.push(JSON.stringify(route_data));
    }

    if (updates.length === 0) {
      res.status(400).json({ error: 'Nincs frissítendő adat' });
      return;
    }

    values.push(req.params.id, req.userId);

    db.run(
      `UPDATE saved_routes SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
      values,
      function(err) {
        if (err) {
          res.status(500).json({ error: 'Frissítési hiba' });
          return;
        }

        if (this.changes === 0) {
          res.status(404).json({ error: 'Útvonal nem található' });
          return;
        }

        res.json({ message: 'Útvonal sikeresen frissítve' });
      }
    );
  }
);

// Delete a saved route
router.delete('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  db.run(
    'DELETE FROM saved_routes WHERE id = ? AND user_id = ?',
    [req.params.id, req.userId],
    function(err) {
      if (err) {
        res.status(500).json({ error: 'Törlési hiba' });
        return;
      }

      if (this.changes === 0) {
        res.status(404).json({ error: 'Útvonal nem található' });
        return;
      }

      res.json({ message: 'Útvonal sikeresen törölve' });
    }
  );
});

export default router;
