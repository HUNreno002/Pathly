import { RouteRequest, RouteResponse, Route } from '../types';
import { ValhallaService } from './valhalla.service';
import { MockRoutingService } from './mock-routing.service';

/**
 * Főbb routing szolgáltatás - Valhalla-t használ autós/kerékpáros/gyalogos útvonalakhoz
 */
export class RoutingService {
  private valhallaService: ValhallaService;

  constructor() {
    this.valhallaService = new ValhallaService();
  }

  /**
   * Útvonal számítás - minden nem-transit módhoz Valhallát használ
   */
  async calculateRoute(request: RouteRequest): Promise<RouteResponse> {
    const startTime = Date.now();

    try {
      let routes: Route[] = [];

      // Transit routing -> külön OTP service kell
      if (request.mode === 'transit') {
        throw new Error('Transit routing should use TransitService');
      }

      // Minden más mód -> Valhalla
      routes = await this.calculateWithValhalla(request);

      const processingTime = Date.now() - startTime;

      return {
        routes,
        metadata: {
          request_time: new Date().toISOString(),
          processing_time_ms: processingTime,
          origin: request.origin,
          destination: request.destination,
          mode: request.mode
        }
      };
    } catch (error) {
      console.error('Routing error:', error);
      
      // Fallback mock adatokra fejlesztés/teszt alatt
      if (process.env.NODE_ENV === 'development') {
        console.warn('Valhalla unavailable, using mock data');
        const routes = MockRoutingService.createAlternativeRoutes(request);
        
        return {
          routes,
          metadata: {
            request_time: new Date().toISOString(),
            processing_time_ms: Date.now() - startTime,
            origin: request.origin,
            destination: request.destination,
            mode: request.mode
          }
        };
      }
      
      throw error;
    }
  }

  /**
   * Valhalla routing számítás minden módhoz
   */
  private async calculateWithValhalla(request: RouteRequest): Promise<Route[]> {
    try {
      return await this.valhallaService.calculateRoute(request);
    } catch (error) {
      console.error('Valhalla routing error:', error);
      throw error;
    }
  }

  /**
   * Health check - Valhalla elérhetőség
   */
  async healthCheck(): Promise<{
    valhalla: boolean;
  }> {
    return {
      valhalla: await this.valhallaService.healthCheck()
    };
  }
}

export const routingService = new RoutingService();
