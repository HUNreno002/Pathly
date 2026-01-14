import { Router, Response } from 'express';
import { transitService } from '../services/transit.service';

const router = Router();

// Get real-time transit information
router.get('/realtime/:stopId', async (req, res: Response) => {
  try {
    // OTP Index API provides scheduled times; real-time GTFS-RT enrichment is optional.
    // For now we return the stop times from OTP if available.
    const timeRange = req.query.timeRange ? parseInt(req.query.timeRange as string, 10) : undefined;
    const data = await transitService.getStopTimes(req.params.stopId, isNaN(timeRange as any) ? undefined : timeRange);
    res.json(data);
  } catch (error: any) {
    console.error('Real-time transit error:', error);
    res.status(500).json({ 
      error: 'Real-time adatok lekérési hiba', 
      message: error.message 
    });
  }
});

// Get nearby transit stops
router.get('/stops/nearby', async (req, res: Response) => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const radius = parseInt(req.query.radius as string) || 500;

    if (isNaN(lat) || isNaN(lng)) {
      res.status(400).json({ error: 'Érvénytelen koordináták' });
      return;
    }

    const stops = await transitService.getNearbyStops({ lat, lng }, radius);
    res.json({
      stops,
      lat,
      lng,
      radius
    });
  } catch (error: any) {
    console.error('Nearby stops error:', error);
    res.status(500).json({ 
      error: 'Közeli megállók lekérési hiba', 
      message: error.message 
    });
  }
});

// Get stop times (timetable) for a stop
router.get('/stops/:stopId/stoptimes', async (req, res: Response) => {
  try {
    const timeRange = req.query.timeRange ? parseInt(req.query.timeRange as string, 10) : undefined;
    const data = await transitService.getStopTimes(req.params.stopId, isNaN(timeRange as any) ? undefined : timeRange);
    res.json(data);
  } catch (error: any) {
    console.error('Stop times error:', error);
    res.status(500).json({
      error: 'Megálló menetrend lekérési hiba',
      message: error.message
    });
  }
});

export default router;
