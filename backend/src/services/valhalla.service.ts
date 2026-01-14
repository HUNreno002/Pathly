import axios from 'axios';
import { RouteRequest, Route, RouteLeg, RouteGeometry, RouteSummary } from '../types';

interface ValhallaLocation {
  lat: number;
  lon: number;
}

interface ValhallaRequest {
  locations: ValhallaLocation[];
  costing: string;
  costing_options?: any;
  directions_options?: {
    units: string;
    language: string;
    narrative?: boolean;
  };
  alternates?: number;
  exclude_polygons?: any[];
}

interface ValhallaManeuver {
  type: number;
  instruction: string;
  verbal_pre_transition_instruction?: string;
  street_names?: string[];
  time: number;
  length: number;
  begin_shape_index: number;
  end_shape_index: number;
}

interface ValhallaLeg {
  summary: {
    time: number;
    length: number;
    min_lat: number;
    min_lon: number;
    max_lat: number;
    max_lon: number;
  };
  maneuvers: ValhallaManeuver[];
  shape: string;
}

interface ValhallaTrip {
  locations: ValhallaLocation[];
  legs: ValhallaLeg[];
  summary: {
    time: number;
    length: number;
    min_lat: number;
    min_lon: number;
    max_lat: number;
    max_lon: number;
  };
  status_message: string;
  status: number;
  units: string;
  language: string;
}

interface ValhallaResponse {
  trip: ValhallaTrip;
  alternates?: Array<ValhallaTrip | { trip: ValhallaTrip }>;
}

export class ValhallaService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.VALHALLA_BASE_URL || 'http://localhost:8002';
  }

  /**
   * Valhalla routing számítás
   */
  async calculateRoute(request: RouteRequest): Promise<Route[]> {
    try {
      const valhallaRequest = this.buildValhallaRequest(request);
      
      const response = await axios.post<ValhallaResponse>(
        `${this.baseUrl}/route`,
        valhallaRequest,
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 30000
        }
      );

      const routes: Route[] = [];
      
      // Fő útvonal
      if (response.data.trip && response.data.trip.legs && response.data.trip.legs.length > 0) {
        routes.push(this.convertValhallaRoute(response.data.trip, request, 'main'));
      }

      // Alternatív útvonalak
      if (response.data.alternates && Array.isArray(response.data.alternates)) {
        response.data.alternates.forEach((alt, index) => {
          const altTrip = (alt as any)?.trip ?? alt;
          if (altTrip && altTrip.legs && altTrip.legs.length > 0) {
            routes.push(this.convertValhallaRoute(altTrip, request, `alt-${index + 1}`));
          }
        });
      }

      return routes;
    } catch (error: any) {
      console.error('❌ Valhalla routing error:', error.response?.data || error.message);
      throw new Error(`Valhalla routing failed: ${error.message}`);
    }
  }

  /**
   * Valhalla kérés építése
   */
  private buildValhallaRequest(request: RouteRequest): ValhallaRequest {
    const { origin, destination, mode, alternatives = 3 } = request;

    const valhallaRequest: ValhallaRequest = {
      locations: [
        { lat: origin.lat, lon: origin.lng },
        { lat: destination.lat, lon: destination.lng }
      ],
      costing: this.getModeCosting(mode),
      directions_options: {
        units: 'kilometers',
        language: 'hu-HU',
        narrative: true
      },
      alternates: Math.min(alternatives, 5) // Valhalla max 5 alternatíva
    };

    // Costing options a közlekedési mód és preferenciák szerint
    valhallaRequest.costing_options = this.buildCostingOptions(request);

    return valhallaRequest;
  }

  /**
   * Közlekedési mód -> Valhalla costing konverzió
   */
  private getModeCosting(mode: string): string {
    const costingMap: Record<string, string> = {
      'car': 'auto',
      'motorcycle': 'motorcycle',
      'bike': 'bicycle',
      'pedestrian': 'pedestrian',
      'scooter': 'motor_scooter'
    };

    return costingMap[mode] || 'auto';
  }

  /**
   * Costing options építése a felhasználói preferenciák szerint
   */
  private buildCostingOptions(request: RouteRequest): any {
    const options: any = {};
    const costing = this.getModeCosting(request.mode);

    // Autós/motoros opciók
    if (costing === 'auto' || costing === 'motorcycle') {
      options[costing] = {
        use_highways: request.avoid_highways ? 0 : 1,
        use_tolls: request.avoid_tolls ? 0 : 1,
        use_ferry: request.avoid_ferries ? 0 : 1,
      };

      // Optimalizálási stratégia
      if (request.optimization === 'shortest') {
        options[costing].shortest = true;
      }

      // Jármű magasság/súly korlátozások (teherautókhoz)
      if (request.vehicle_height) {
        options[costing].height = request.vehicle_height;
      }
      if (request.vehicle_weight) {
        options[costing].weight = request.vehicle_weight;
      }
      if (request.vehicle_axle_weight) {
        options[costing].axle_load = request.vehicle_axle_weight;
      }
    }

    // Kerékpár opciók
    if (costing === 'bicycle') {
      options.bicycle = {
        bicycle_type: 'Road', // vagy 'Hybrid', 'Mountain', 'Cross'
        use_roads: 0.5,
        use_hills: request.optimization === 'shortest' ? 0.3 : 0.5
      };
    }

    // Gyalogos opciók
    if (costing === 'pedestrian') {
      options.pedestrian = {
        walking_speed: 5.1, // km/h
        walkway_factor: 1.0,
        sidewalk_factor: 1.0,
        use_ferry: request.avoid_ferries ? 0 : 1
      };
    }

    return options;
  }

  /**
   * Valhalla útvonal konvertálása saját formátumra
   */
  private convertValhallaRoute(
    trip: ValhallaTrip,
    request: RouteRequest,
    routeId: string
  ): Route {
    // Ellenőrizzük hogy van-e legs
    if (!trip.legs || trip.legs.length === 0) {
      throw new Error('Valhalla response has no legs');
    }

    // Használjuk az első leg shape-jét a geometriához
    const geometry = this.decodePolyline(trip.legs[0].shape);
    const legs = this.convertLegs(trip.legs, request.mode);

    const summary: RouteSummary = {
      distance_meters: Math.round(trip.summary.length * 1000), // km -> m
      duration_seconds: Math.round(trip.summary.time)
    };

    return {
      id: routeId,
      summary,
      geometry,
      legs,
      optimization_type: request.optimization || 'fastest'
    };
  }

  /**
   * Valhalla legs konvertálása saját formátumra
   */
  private convertLegs(valhallaLegs: ValhallaLeg[], mode: RouteLeg['mode']): RouteLeg[] {
    return valhallaLegs.map(leg => {
      // Dekódoljuk a teljes leg geometriáját
      const legGeometry = this.decodePolyline(leg.shape);
      
      const steps = leg.maneuvers.map(maneuver => {
        // Kivágjuk a geometriát az adott maneuver-hez
        const stepCoords = legGeometry.coordinates.slice(
          maneuver.begin_shape_index,
          maneuver.end_shape_index + 1
        );

        return {
          distance_meters: Math.round(maneuver.length * 1000),
          duration_seconds: Math.round(maneuver.time),
          instruction: maneuver.instruction,
          geometry: {
            type: 'LineString' as const,
            coordinates: stepCoords
          },
          maneuver: this.convertManeuverType(maneuver.type),
          street_name: maneuver.street_names?.[0] || undefined
        };
      });

      // Leg start és end koordináták
      const firstCoord = legGeometry.coordinates[0];
      const lastCoord = legGeometry.coordinates[legGeometry.coordinates.length - 1];

      return {
        mode,
        distance_meters: Math.round(leg.summary.length * 1000),
        duration_seconds: Math.round(leg.summary.time),
        from: {
          lat: firstCoord[1],
          lng: firstCoord[0]
        },
        to: {
          lat: lastCoord[1],
          lng: lastCoord[0]
        },
        steps
      };
    });
  }

  /**
   * Valhalla maneuver típusok konvertálása
   */
  private convertManeuverType(valhallaType: number): string {
    const typeMap: Record<number, string> = {
      0: 'none',
      1: 'start',
      2: 'start_right',
      3: 'start_left',
      4: 'destination',
      5: 'destination_right',
      6: 'destination_left',
      7: 'becomes',
      8: 'continue',
      9: 'slight_right',
      10: 'right',
      11: 'sharp_right',
      12: 'uturn_right',
      13: 'uturn_left',
      14: 'sharp_left',
      15: 'left',
      16: 'slight_left',
      17: 'ramp_straight',
      18: 'ramp_right',
      19: 'ramp_left',
      20: 'exit_right',
      21: 'exit_left',
      22: 'stay_straight',
      23: 'stay_right',
      24: 'stay_left',
      25: 'merge',
      26: 'roundabout_enter',
      27: 'roundabout_exit',
      28: 'ferry_enter',
      29: 'ferry_exit'
    };

    return typeMap[valhallaType] || 'unknown';
  }

  /**
   * Valhalla polyline dekódolása (encoded polyline precision 6)
   */
  private decodePolyline(encoded: string, precision: number = 6): RouteGeometry {
    const coordinates: [number, number][] = [];
    let index = 0;
    let lat = 0;
    let lng = 0;
    const factor = Math.pow(10, precision);

    while (index < encoded.length) {
      let b: number;
      let shift = 0;
      let result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);

      const deltaLat = ((result & 1) !== 0 ? ~(result >> 1) : (result >> 1));
      lat += deltaLat;

      shift = 0;
      result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);

      const deltaLng = ((result & 1) !== 0 ? ~(result >> 1) : (result >> 1));
      lng += deltaLng;

      coordinates.push([lng / factor, lat / factor]);
    }

    return {
      type: 'LineString',
      coordinates
    };
  }

  /**
   * Szolgáltatás health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/status`, { timeout: 5000 });
      return response.status === 200;
    } catch {
      return false;
    }
  }
}
