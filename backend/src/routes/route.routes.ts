import { Router, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { AuthRequest, authenticateToken, optionalAuth } from '../middleware/auth.middleware';
import { routingService } from '../services/routing.service';
import { transitService } from '../services/transit.service';
import { RouteRequest } from '../types';
import db from '../database';

const router = Router();

// Calculate route
router.post(
  '/calculate',
  optionalAuth,
  [
    body('origin.lat').isFloat({ min: 45.7, max: 48.6 }).withMessage('Érvénytelen origin koordináta'),
    body('origin.lng').isFloat({ min: 16.1, max: 22.9 }).withMessage('Érvénytelen origin koordináta'),
    body('destination.lat').isFloat({ min: 45.7, max: 48.6 }).withMessage('Érvénytelen destination koordináta'),
    body('destination.lng').isFloat({ min: 16.1, max: 22.9 }).withMessage('Érvénytelen destination koordináta'),
    body('mode').isIn(['car', 'bike', 'pedestrian', 'transit']).withMessage('Érvénytelen közlekedési mód')
  ],
  async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    let routeRequest: RouteRequest | undefined;

    try {
      routeRequest = req.body as RouteRequest;

      let result;
      if (routeRequest.mode === 'transit') {
        result = await transitService.calculateTransitRoute(routeRequest);
      } else {
        result = await routingService.calculateRoute(routeRequest);
      }

      // Save to search history if user is authenticated
      if (req.userId) {
        db.run(
          `INSERT INTO search_history (user_id, origin_lat, origin_lng, origin_address, 
           destination_lat, destination_lng, destination_address, mode) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            req.userId,
            routeRequest.origin.lat,
            routeRequest.origin.lng,
            routeRequest.origin.address || null,
            routeRequest.destination.lat,
            routeRequest.destination.lng,
            routeRequest.destination.address || null,
            routeRequest.mode
          ]
        );
      }

      res.json(result);
    } catch (error: any) {
      console.error('Route calculation error:', error);

      const message = error?.message || 'Ismeretlen hiba';
      const isOtpUnavailable =
        routeRequest?.mode === 'transit' &&
        typeof message === 'string' &&
        message.includes('OTP (OpenTripPlanner) nem elérhető');

      res.status(isOtpUnavailable ? 503 : 500).json({
        error: isOtpUnavailable ? 'Tömegközlekedés jelenleg nem elérhető' : 'Útvonalszámítási hiba',
        message
      });
    }
  }
);

// Get search history
router.get('/history', authenticateToken, (req: AuthRequest, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 20;

  db.all(
    `SELECT * FROM search_history 
     WHERE user_id = ? 
     ORDER BY searched_at DESC 
     LIMIT ?`,
    [req.userId, limit],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: 'Adatbázis hiba' });
        return;
      }

      res.json({ history: rows });
    }
  );
});

// Clear search history
router.delete('/history', authenticateToken, (req: AuthRequest, res: Response) => {
  db.run(
    'DELETE FROM search_history WHERE user_id = ?',
    [req.userId],
    (err) => {
      if (err) {
        res.status(500).json({ error: 'Adatbázis hiba' });
        return;
      }

      res.json({ message: 'Keresési előzmények törölve' });
    }
  );
});

// Health check for routing services
router.get('/health', async (_req, res: Response) => {
  try {
    const health = await routingService.healthCheck();
    const otp = await transitService.healthCheck();
    res.json({
      status: 'ok',
      services: health,
      transit: { otp }
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      message: 'Routing service health check failed'
    });
  }
});

export default router;
