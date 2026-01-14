import { Router, Response } from 'express';
import { query, validationResult } from 'express-validator';
import { geocodingService } from '../services/geocoding.service';

const router = Router();

// Forward geocoding (address/place to coordinates)
router.get(
  '/search',
  [
    query('q').trim().notEmpty().withMessage('Keresési kifejezés megadása kötelező')
  ],
  async (req: any, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    try {
      const query = req.query.q as string;
      const results = await geocodingService.geocode(query);

      res.json({ results });
    } catch (error: any) {
      console.error('Geocoding error:', error);
      res.status(500).json({ 
        error: 'Geocoding hiba', 
        message: error.message 
      });
    }
  }
);

// Reverse geocoding (coordinates to address)
router.get(
  '/reverse',
  [
    query('lat').isFloat({ min: 45.7, max: 48.6 }).withMessage('Érvénytelen szélesség'),
    query('lng').isFloat({ min: 16.1, max: 22.9 }).withMessage('Érvénytelen hosszúság')
  ],
  async (req: any, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    try {
      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);

      const result = await geocodingService.reverseGeocode(lat, lng);

      res.json({ result });
    } catch (error: any) {
      console.error('Reverse geocoding error:', error);
      res.status(500).json({ 
        error: 'Reverse geocoding hiba', 
        message: error.message 
      });
    }
  }
);

export default router;
