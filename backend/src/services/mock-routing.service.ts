import { RouteRequest, Route, RouteGeometry } from '../types';

/**
 * Mock routing service for development without external routing engines
 * Provides realistic-looking routes for Hungarian cities
 */
export class MockRoutingService {
  /**
   * Calculate Haversine distance between two points
   */
  private static calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371e3; // Earth radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Generate intermediate waypoints to simulate road routing
   */
  private static generateWaypoints(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
    numPoints: number = 8
  ): [number, number][] {
    const waypoints: [number, number][] = [[originLng, originLat]];

    // Add some curvature to simulate real roads
    for (let i = 1; i < numPoints; i++) {
      const t = i / numPoints;
      
      // Linear interpolation with sinusoidal deviation
      const lat = originLat + (destLat - originLat) * t;
      const lng = originLng + (destLng - originLng) * t;
      
      // Add slight deviation to make it look like roads
      const deviation = Math.sin(t * Math.PI) * 0.02; // Small random deviation
      const perpLat = -(destLng - originLng) * deviation;
      const perpLng = (destLat - originLat) * deviation;
      
      waypoints.push([lng + perpLng, lat + perpLat] as [number, number]);
    }

    waypoints.push([destLng, destLat]);
    return waypoints;
  }

  /**
   * Estimate travel time based on distance and mode
   */
  private static estimateDuration(distanceMeters: number, mode: string): number {
    let avgSpeed: number;
    
    switch (mode) {
      case 'pedestrian':
        avgSpeed = 5 * 1000 / 3600; // 5 km/h
        break;
      case 'bike':
        avgSpeed = 15 * 1000 / 3600; // 15 km/h
        break;
      case 'motorcycle':
        avgSpeed = 60 * 1000 / 3600; // 60 km/h
        break;
      case 'car':
      default:
        // City driving: 40 km/h, highway: 90 km/h
        // Assume mix based on distance
        if (distanceMeters < 5000) {
          avgSpeed = 30 * 1000 / 3600; // City
        } else if (distanceMeters < 50000) {
          avgSpeed = 50 * 1000 / 3600; // Mixed
        } else {
          avgSpeed = 80 * 1000 / 3600; // Highway
        }
        break;
    }

    return distanceMeters / avgSpeed;
  }

  /**
   * Generate mock route steps with instructions
   */
  private static generateSteps(
    waypoints: [number, number][],
    distanceMeters: number,
    durationSeconds: number,
    mode: string
  ): any[] {
    const steps = [];
    const numSteps = Math.min(waypoints.length - 1, 5);
    
    // Departure
    steps.push({
      instruction: mode === 'pedestrian' 
        ? 'Indulás gyalogosan' 
        : mode === 'bike'
        ? 'Indulás kerékpárral'
        : 'Indulás',
      distance_meters: Math.round(distanceMeters * 0.1),
      duration_seconds: Math.round(durationSeconds * 0.1),
      geometry: {
        type: 'LineString' as const,
        coordinates: [waypoints[0], waypoints[1]]
      },
      maneuver: 'depart',
      street_name: 'Kezdőpont'
    });

    // Middle steps
    for (let i = 1; i < numSteps; i++) {
      const maneuvers = ['turn-left', 'turn-right', 'continue', 'merge'];
      const maneuver = maneuvers[Math.floor(Math.random() * maneuvers.length)];
      
      const instructions = {
        'turn-left': 'Fordulj balra',
        'turn-right': 'Fordulj jobbra',
        'continue': 'Haladj tovább egyenesen',
        'merge': 'Kapcsolódj be'
      };

      const startIdx = Math.floor((i / numSteps) * (waypoints.length - 1));
      const endIdx = Math.floor(((i + 1) / numSteps) * (waypoints.length - 1));

      steps.push({
        instruction: instructions[maneuver as keyof typeof instructions],
        distance_meters: Math.round(distanceMeters / numSteps),
        duration_seconds: Math.round(durationSeconds / numSteps),
        geometry: {
          type: 'LineString' as const,
          coordinates: waypoints.slice(startIdx, endIdx + 1)
        },
        maneuver,
        street_name: `${i}. utcaszakasz`
      });
    }

    // Arrival
    steps.push({
      instruction: 'Megérkeztél a célhoz',
      distance_meters: Math.round(distanceMeters * 0.1),
      duration_seconds: Math.round(durationSeconds * 0.1),
      geometry: {
        type: 'LineString' as const,
        coordinates: [waypoints[waypoints.length - 2], waypoints[waypoints.length - 1]]
      },
      maneuver: 'arrive',
      street_name: 'Célpont'
    });

    return steps;
  }

  /**
   * Create mock route with realistic waypoints and instructions
   */
  static createMockRoute(request: RouteRequest, routeIndex: number = 0): Route {
    const { origin, destination, mode } = request;
    
    // Calculate distance
    const distance = this.calculateDistance(origin.lat, origin.lng, destination.lat, destination.lng);
    
    // Generate waypoints to simulate road routing
    const waypoints = this.generateWaypoints(origin.lat, origin.lng, destination.lat, destination.lng);
    
    // Calculate actual path distance (slightly longer than straight line)
    const pathDistance = distance * (1.2 + Math.random() * 0.3); // 20-50% longer than direct
    
    // Estimate duration
    const duration = this.estimateDuration(pathDistance, mode);
    
    // Create geometry
    const geometry: RouteGeometry = {
      type: 'LineString',
      coordinates: waypoints
    };
    
    // Generate steps
    const steps = this.generateSteps(waypoints, pathDistance, duration, mode);
    
    return {
      id: `mock_route_${routeIndex + 1}`,
      summary: {
        distance_meters: Math.round(pathDistance),
        duration_seconds: Math.round(duration)
      },
      geometry,
      legs: [{
        mode: mode as any,
        distance_meters: Math.round(pathDistance),
        duration_seconds: Math.round(duration),
        from: origin,
        to: destination,
        steps
      }],
      optimization_type: request.optimization || 'fastest'
    };
  }

  /**
   * Generate multiple alternative routes
   */
  static createAlternativeRoutes(request: RouteRequest): Route[] {
    const numRoutes = Math.min(request.alternatives || 3, 3);
    const routes: Route[] = [];
    
    for (let i = 0; i < numRoutes; i++) {
      routes.push(this.createMockRoute(request, i));
    }
    
    // Sort by optimization preference
    if (request.optimization === 'shortest') {
      routes.sort((a, b) => a.summary.distance_meters - b.summary.distance_meters);
    } else {
      routes.sort((a, b) => a.summary.duration_seconds - b.summary.duration_seconds);
    }
    
    return routes;
  }
}
