import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createServer } from 'http';
import rateLimit from 'express-rate-limit';

import { initializeDatabase } from './database';
import { initializeWebSocket } from './websocket';
import authRoutes from './routes/auth.routes';
import routeRoutes from './routes/route.routes';
import savedRouteRoutes from './routes/saved-route.routes';
import transitRoutes from './routes/transit.routes';
import geocodingRoutes from './routes/geocoding.routes';
import { errorHandler } from './middleware/error.middleware';

dotenv.config();

const app: Application = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: 'Túl sok kérés ebből az IP címből, kérjük próbálja újra később.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/saved-routes', savedRouteRoutes);
app.use('/api/transit', transitRoutes);
app.use('/api/geocoding', geocodingRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use(errorHandler);

// Initialize database and WebSocket
async function startServer() {
  try {
    await initializeDatabase();
    console.log('✓ Adatbázis inicializálva');

    initializeWebSocket(server);
    console.log('✓ WebSocket szerver inicializálva');

    server.listen(PORT, () => {
      console.log(`\n🚀 Pathly Backend fut a következő címen: http://localhost:${PORT}`);
      console.log(`📍 Környezet: ${process.env.NODE_ENV || 'development'}\n`);
    });
  } catch (error) {
    console.error('❌ Szerver indítási hiba:', error);
    process.exit(1);
  }
}

startServer();

export { app, server };
