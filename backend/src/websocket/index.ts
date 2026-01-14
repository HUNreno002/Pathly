import { Server as HTTPServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: number;
  isAlive?: boolean;
}

let wss: WebSocketServer;

export function initializeWebSocket(server: HTTPServer): void {
  wss = new WebSocketServer({ 
    server,
    path: '/ws'
  });

  wss.on('connection', (ws: AuthenticatedWebSocket, req) => {
    console.log('New WebSocket connection');

    ws.isAlive = true;

    // Handle authentication
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (token) {
      try {
        const secret = process.env.JWT_SECRET || 'your-secret-key';
        const decoded = jwt.verify(token, secret) as { userId: number };
        ws.userId = decoded.userId;
        console.log(`WebSocket authenticated for user ${ws.userId}`);
      } catch (error) {
        console.log('WebSocket authentication failed');
      }
    }

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (message: string) => {
      try {
        const data = JSON.parse(message.toString());
        handleWebSocketMessage(ws, data);
      } catch (error) {
        console.error('WebSocket message parsing error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket connection closed');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'connection',
      message: 'Connected to Pathly WebSocket server',
      timestamp: new Date().toISOString()
    }));
  });

  // Heartbeat to detect broken connections
  const interval = setInterval(() => {
    wss.clients.forEach((ws: AuthenticatedWebSocket) => {
      if (ws.isAlive === false) {
        return ws.terminate();
      }

      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });
}

function handleWebSocketMessage(ws: AuthenticatedWebSocket, data: any): void {
  switch (data.type) {
    case 'subscribe_realtime':
      // Subscribe to real-time updates for specific routes or stops
      handleRealtimeSubscription(ws, data);
      break;

    case 'unsubscribe_realtime':
      // Unsubscribe from real-time updates
      handleRealtimeUnsubscription(ws, data);
      break;

    case 'ping':
      ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
      break;

    default:
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Unknown message type' 
      }));
  }
}

function handleRealtimeSubscription(ws: AuthenticatedWebSocket, data: any): void {
  // TODO: Implement real-time subscription logic
  // This would subscribe the client to receive real-time updates for specific routes/stops
  
  ws.send(JSON.stringify({
    type: 'subscription_confirmed',
    data: data.subscription,
    timestamp: new Date().toISOString()
  }));
}

function handleRealtimeUnsubscription(ws: AuthenticatedWebSocket, _data: any): void {
  // TODO: Implement unsubscription logic
  
  ws.send(JSON.stringify({
    type: 'unsubscription_confirmed',
    timestamp: new Date().toISOString()
  }));
}

// Broadcast real-time updates to all connected clients
export function broadcastRealtimeUpdate(update: any): void {
  if (!wss) return;

  const message = JSON.stringify({
    type: 'realtime_update',
    data: update,
    timestamp: new Date().toISOString()
  });

  wss.clients.forEach((client: AuthenticatedWebSocket) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Send update to specific user
export function sendToUser(userId: number, data: any): void {
  if (!wss) return;

  const message = JSON.stringify({
    ...data,
    timestamp: new Date().toISOString()
  });

  wss.clients.forEach((client: AuthenticatedWebSocket) => {
    if (client.userId === userId && client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}
