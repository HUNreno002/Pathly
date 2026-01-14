import axios, { AxiosError, AxiosInstance } from 'axios';
import {
  Coordinate,
  Route,
  RouteGeometry,
  RouteLeg,
  RouteRequest,
  RouteResponse,
  RouteStep,
} from '../types';

export class TransitService {
  private otpBaseUrl: string;
  private bkkApiKey: string;
  private bkkRealtimeUrl: string;
  private http: AxiosInstance;

  constructor() {
    this.otpBaseUrl = process.env.OTP_BASE_URL || 'http://localhost:8080/otp';
    this.bkkApiKey = process.env.BKK_API_KEY || '';
    this.bkkRealtimeUrl = process.env.BKK_REALTIME_URL || '';

    this.http = axios.create({
      timeout: parseInt(process.env.OTP_TIMEOUT_MS || '15000', 10),
    });
  }

  async calculateTransitRoute(request: RouteRequest): Promise<RouteResponse> {
    const startTime = Date.now();

    try {
      const { query } = this.buildTransmodelTripQuery(request);

      // OTP 2.x exposes transit routing via Transmodel GraphQL
      // Endpoint: POST {otpBaseUrl}/transmodel/v3
      const response = await this.http.post(`${this.otpBaseUrl}/transmodel/v3`, { query });

      const routes = this.parseTransmodelTripResponse(response.data, request);

      // Enrich with real-time data if available
      if (this.bkkApiKey) {
        await this.enrichWithRealTimeData(routes);
      }

      const processingTime = Date.now() - startTime;

      return {
        routes,
        metadata: {
          request_time: new Date().toISOString(),
          processing_time_ms: processingTime,
          origin: request.origin,
          destination: request.destination,
          mode: 'transit'
        }
      };
    } catch (error) {
      const message = this.humanizeOtpError(error);
      console.error('Transit routing error:', message);
      throw new Error(message);
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      // OTP 2.9 exposes server info at GET {otpBaseUrl}
      // Example: GET http://localhost:8080/otp -> { version: ... }
      const res = await this.http.get(`${this.otpBaseUrl}`);
      return Boolean(res.data?.version?.version || res.data?.version);
    } catch {
      return false;
    }
  }

  private buildTransmodelTripQuery(request: RouteRequest): { query: string } {
    const { origin, destination, departure_time, arrival_time } = request;

    // In our API `alternatives` means "extra" routes; Transmodel uses total trip patterns.
    const requestedAlternatives = Math.max(0, Math.min(3, request.alternatives ?? 0));
    const numTripPatterns = Math.max(1, 1 + requestedAlternatives);

    let dateTime: string;
    let arriveBy: boolean;
    if (departure_time) {
      dateTime = new Date(departure_time).toISOString();
      arriveBy = false;
    } else if (arrival_time) {
      dateTime = new Date(arrival_time).toISOString();
      arriveBy = true;
    } else {
      dateTime = new Date().toISOString();
      arriveBy = false;
    }

    // Note: OTP transmodel GraphQL accepts literal dateTime and arriveBy.
    // We embed values directly to avoid relying on introspection-enabled variable types.
    const query = `query {
  trip(
    from: { coordinates: { latitude: ${origin.lat} longitude: ${origin.lng} } }
    to: { coordinates: { latitude: ${destination.lat} longitude: ${destination.lng} } }
    dateTime: "${dateTime}"
    arriveBy: ${arriveBy ? 'true' : 'false'}
    numTripPatterns: ${numTripPatterns}
  ) {
    tripPatterns {
      expectedStartTime
      expectedEndTime
      duration
      walkDistance
      legs {
        mode
        expectedStartTime
        expectedEndTime
        duration
        distance
        pointsOnLink { points }
        steps {
          distance
          relativeDirection
          streetName
          heading
          exit
          stayOn
          area
          latitude
          longitude
        }
        fromPlace {
          name
          latitude
          longitude
          quay { id }
        }
        toPlace {
          name
          latitude
          longitude
          quay { id }
        }
        line {
          id
          publicCode
          name
          authority { id name }
        }
      }
    }
  }
}`;

    return { query };
  }

  private parseTransmodelTripResponse(data: any, request: RouteRequest): Route[] {
    if (data?.errors?.length) {
      const msg = data.errors?.[0]?.message;
      throw new Error(typeof msg === 'string' ? msg : 'OTP Transmodel GraphQL hiba.' );
    }

    const patterns = data?.data?.trip?.tripPatterns;

    if (!Array.isArray(patterns) || patterns.length === 0) {
      throw new Error('Nem található tömegközlekedési útvonal erre a keresésre.');
    }

    const routes = patterns.map((pattern: any, index: number) => {
      const legsRaw = Array.isArray(pattern.legs) ? pattern.legs : [];
      const legs: RouteLeg[] = legsRaw.map((leg: any) => this.parseTransmodelLeg(leg));

      const distanceMeters = legs.length
        ? Math.round(legs.reduce((sum, leg) => sum + (leg.distance_meters || 0), 0))
        : Math.round(pattern.walkDistance || 0);

      const durationSeconds = Math.round(pattern.duration ?? (legs.reduce((sum, leg) => sum + (leg.duration_seconds || 0), 0)));

      const transfers = Math.max(
        0,
        legs.filter(l => l.mode === 'transit').length - 1
      );

      const geometry = this.buildGeometryFromTransmodelLegs(legsRaw);

      return {
        id: index === 0 ? 'main' : `alt-${index}`,
        summary: {
          distance_meters: distanceMeters,
          duration_seconds: durationSeconds,
          departure_time: pattern.expectedStartTime ? new Date(pattern.expectedStartTime).toISOString() : undefined,
          arrival_time: pattern.expectedEndTime ? new Date(pattern.expectedEndTime).toISOString() : undefined,
          transfers,
        },
        geometry,
        legs,
        optimization_type: request.optimization || 'fastest',
      } satisfies Route;
    });

    return this.sortRoutesByOptimization(routes, request.optimization);
  }

  private parseTransmodelLeg(leg: any): RouteLeg {
    const fromPlace = leg?.fromPlace;
    const toPlace = leg?.toPlace;
    const fromQuayId = fromPlace?.quay?.id;
    const toQuayId = toPlace?.quay?.id;

    const fallbackLine: RouteGeometry | null =
      typeof fromPlace?.longitude === 'number' &&
      typeof fromPlace?.latitude === 'number' &&
      typeof toPlace?.longitude === 'number' &&
      typeof toPlace?.latitude === 'number'
        ? {
            type: 'LineString',
            coordinates: [
              [fromPlace.longitude, fromPlace.latitude],
              [toPlace.longitude, toPlace.latitude],
            ],
          }
        : null;

    const legGeometry = this.buildGeometryFromPointsOnLink(leg?.pointsOnLink?.points) ?? fallbackLine;

    const baseLeg: RouteLeg = {
      mode: this.mapOTPMode(String(leg?.mode ?? '')) as any,
      distance_meters: Math.round(leg?.distance ?? 0),
      duration_seconds: Math.round(leg?.duration ?? 0),
      departure_time: leg?.expectedStartTime ? new Date(leg.expectedStartTime).toISOString() : undefined,
      arrival_time: leg?.expectedEndTime ? new Date(leg.expectedEndTime).toISOString() : undefined,
      geometry: legGeometry ?? undefined,
      from: {
        lat: fromPlace?.latitude,
        lng: fromPlace?.longitude,
        name: fromPlace?.name,
      },
      to: {
        lat: toPlace?.latitude,
        lng: toPlace?.longitude,
        name: toPlace?.name,
      },
    };

    const line = leg?.line;
    if (line && baseLeg.mode === 'transit') {
      const authority = line?.authority;

      return {
        ...baseLeg,
        transit_details: {
          line: {
            id: String(line?.id ?? line?.publicCode ?? 'unknown'),
            short_name: String(line?.publicCode ?? ''),
            long_name: line?.name ?? undefined,
            type: this.mapTransitType(String(leg?.mode ?? '')) as any,
            agency: {
              id: String(authority?.id ?? ''),
              name: String(authority?.name ?? ''),
              url: undefined,
            },
          },
          headsign: String(toPlace?.name ?? ''),
          stops_count: 0,
          departure_stop: {
            id: String(fromQuayId ?? ''),
            name: String(fromPlace?.name ?? ''),
            lat: fromPlace?.latitude,
            lng: fromPlace?.longitude,
          },
          arrival_stop: {
            id: String(toQuayId ?? ''),
            name: String(toPlace?.name ?? ''),
            lat: toPlace?.latitude,
            lng: toPlace?.longitude,
          },
          real_time: false,
        },
      };
    }

    // For walking legs, use PathGuidance steps when available.
    if (baseLeg.mode === 'pedestrian' && baseLeg.from?.lat != null && baseLeg.from?.lng != null && baseLeg.to?.lat != null && baseLeg.to?.lng != null) {
      const steps = this.parseTransmodelWalkingSteps(leg?.steps, baseLeg, leg?.pointsOnLink?.points);

      if (steps.length > 0) {
        const legGeomFromSteps = this.buildGeometryFromStepGeometries(steps);
        return {
          ...baseLeg,
          geometry: legGeomFromSteps ?? baseLeg.geometry,
          steps,
        };
      }

      const geometry =
        this.buildGeometryFromPointsOnLink(leg?.pointsOnLink?.points) ??
        ({
          type: 'LineString',
          coordinates: [
            [baseLeg.from.lng, baseLeg.from.lat],
            [baseLeg.to.lng, baseLeg.to.lat],
          ],
        } satisfies RouteGeometry);

      return {
        ...baseLeg,
        geometry,
        steps: [
          {
            instruction: 'WALK',
            distance_meters: baseLeg.distance_meters,
            duration_seconds: baseLeg.duration_seconds,
            geometry,
          },
        ],
      };
    }

    return baseLeg;
  }

  private buildGeometryFromStepGeometries(steps: RouteStep[]): RouteGeometry | null {
    const coords: [number, number][] = [];
    for (const s of steps) {
      const line = s?.geometry?.coordinates;
      if (!Array.isArray(line) || line.length === 0) continue;
      this.appendLineString(coords, line as [number, number][]);
    }
    return coords.length >= 2 ? { type: 'LineString', coordinates: coords } : null;
  }

  private buildGeometryFromTransmodelLegs(legs: any[]): RouteGeometry {
    const coordinates: [number, number][] = [];

    for (const leg of legs) {
      const poly = leg?.pointsOnLink?.points;
      if (typeof poly === 'string' && poly.length > 0) {
        const decoded = this.decodePolyline(poly);
        if (decoded.length > 0) {
          this.appendLineString(coordinates, decoded);
          continue;
        }
      }

      // Fallback: straight line between from/to
      const from = leg?.fromPlace;
      const to = leg?.toPlace;
      const fromLon = from?.longitude;
      const fromLat = from?.latitude;
      const toLon = to?.longitude;
      const toLat = to?.latitude;

      if (typeof fromLon !== 'number' || typeof fromLat !== 'number' || typeof toLon !== 'number' || typeof toLat !== 'number') continue;

      this.appendLineString(coordinates, [
        [fromLon, fromLat],
        [toLon, toLat],
      ]);
    }

    return { type: 'LineString', coordinates };
  }

  private buildGeometryFromPointsOnLink(points?: string): RouteGeometry | null {
    if (typeof points !== 'string' || points.length === 0) return null;
    const decoded = this.decodePolyline(points);
    if (decoded.length < 2) return null;
    return { type: 'LineString', coordinates: decoded };
  }

  private parseTransmodelWalkingSteps(rawSteps: any, leg: RouteLeg, pointsOnLink?: string): RouteStep[] {
    const stepsArray = Array.isArray(rawSteps) ? rawSteps : [];
    if (stepsArray.length === 0) return [];

    // If we have a leg polyline, it gives a much nicer per-step geometry fallback.
    const legGeometry = this.buildGeometryFromPointsOnLink(pointsOnLink);
    const legLine = legGeometry?.coordinates;

    // Collect step points (some steps may be missing lat/lon).
    const stepPoints: Array<[number, number] | null> = stepsArray.map((s: any) => {
      const lat = s?.latitude;
      const lon = s?.longitude;
      if (typeof lat === 'number' && typeof lon === 'number') return [lon, lat];
      return null;
    });

    // Ensure we have an endpoint for the last segment.
    if (stepPoints.length > 0) {
      const last = stepPoints[stepPoints.length - 1];
      if (!last) {
        stepPoints[stepPoints.length - 1] = [leg.to.lng, leg.to.lat];
      }
    }

    const totalDistance = Math.max(1, leg.distance_meters || 1);

    const hasLegLine = Array.isArray(legLine) && legLine.length >= 2;
    const epsilon = 1e-6;
    const isSamePoint = (a: [number, number], b: [number, number]) =>
      Math.abs(a[0] - b[0]) < epsilon && Math.abs(a[1] - b[1]) < epsilon;

    const findNearestIndex = (line: [number, number][], point: [number, number], startIndex: number) => {
      let bestIdx = Math.max(0, Math.min(startIndex, line.length - 1));
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = bestIdx; i < line.length; i++) {
        const dx = line[i][0] - point[0];
        const dy = line[i][1] - point[1];
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    // Build a monotonic list of indices along the polyline for each step point.
    const indices: number[] | null = hasLegLine
      ? (() => {
          const line = legLine as [number, number][];
          const idxs: number[] = [];
          let cursor = 0;
          for (let i = 0; i < stepPoints.length; i++) {
            const pt = stepPoints[i];
            if (!pt) {
              idxs.push(cursor);
              continue;
            }
            const idx = findNearestIndex(line, pt, cursor);
            idxs.push(idx);
            cursor = idx; // monotonic
          }
          // Ensure last index reaches the end directionally
          if (idxs.length > 0) {
            idxs[idxs.length - 1] = Math.max(idxs[idxs.length - 1], line.length - 1);
          }
          return idxs;
        })()
      : null;

    const result: RouteStep[] = [];
    for (let i = 0; i < stepsArray.length; i++) {
      const step = stepsArray[i];
      const nextPoint = stepPoints[i + 1] ?? [leg.to.lng, leg.to.lat];
      const thisPoint = stepPoints[i] ?? (i === 0 ? [leg.from.lng, leg.from.lat] : null);

      const distanceMeters = Math.max(0, Math.round(step?.distance ?? 0));
      const durationSeconds = distanceMeters > 0
        ? Math.max(1, Math.round((leg.duration_seconds || 0) * (distanceMeters / totalDistance)))
        : 0;

      const streetName = typeof step?.streetName === 'string' && step.streetName.trim().length > 0
        ? step.streetName.trim()
        : undefined;

      const rel = typeof step?.relativeDirection === 'string' ? step.relativeDirection : undefined;
      const heading = typeof step?.heading === 'string' ? step.heading : undefined;

      const maneuver = rel ?? heading;

      const instruction = streetName
        ? streetName
        : rel
          ? String(rel)
          : 'WALK';

      // Geometry per step:
      // 1) slice polyline between step points (best)
      // 2) connect step->next (simple)
      // 3) fall back to full leg polyline / straight
      let geometry: RouteGeometry | null = null;

      if (indices && hasLegLine) {
        const line = legLine as [number, number][];
        const startIdx = Math.max(0, Math.min(indices[i] ?? 0, line.length - 1));
        const endIdx = Math.max(startIdx, Math.min(indices[i + 1] ?? (line.length - 1), line.length - 1));
        const sliced = line.slice(startIdx, endIdx + 1);

        if (sliced.length >= 2) {
          const coords = [...sliced];
          if (thisPoint && !isSamePoint(coords[0], thisPoint)) coords.unshift(thisPoint);
          if (nextPoint && !isSamePoint(coords[coords.length - 1], nextPoint)) coords.push(nextPoint);
          geometry = { type: 'LineString', coordinates: coords };
        }
      }

      if (!geometry && thisPoint) {
        geometry = {
          type: 'LineString',
          coordinates: [thisPoint, nextPoint],
        };
      }

      if (!geometry && hasLegLine) {
        geometry = { type: 'LineString', coordinates: legLine as [number, number][] };
      }

      if (!geometry) {
        geometry = {
          type: 'LineString',
          coordinates: [
            [leg.from.lng, leg.from.lat],
            [leg.to.lng, leg.to.lat],
          ],
        };
      }

      result.push({
        instruction,
        distance_meters: distanceMeters,
        duration_seconds: durationSeconds,
        geometry,
        maneuver: maneuver ? String(maneuver) : undefined,
        street_name: streetName,
      });
    }

    // If OTP steps have missing distances, avoid returning a useless list.
    const useful = result.some(s => (s.distance_meters ?? 0) > 0);
    return useful ? result : [];
  }

  private appendLineString(target: [number, number][], line: [number, number][]): void {
    if (line.length === 0) return;
    if (target.length === 0) {
      target.push(...line);
      return;
    }

    const [lastLon, lastLat] = target[target.length - 1];
    const [firstLon, firstLat] = line[0];
    if (lastLon === firstLon && lastLat === firstLat) {
      target.push(...line.slice(1));
    } else {
      target.push(...line);
    }
  }

  private decodePolyline(encoded: string): [number, number][] {
    const coordinates: [number, number][] = [];

    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
      let b = 0;
      let shift = 0;
      let result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && index < encoded.length);

      const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
      lat += dlat;

      shift = 0;
      result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && index < encoded.length);

      const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
      lng += dlng;

      coordinates.push([lng / 1e5, lat / 1e5]);
    }

    return coordinates;
  }

  private sortRoutesByOptimization(routes: Route[], optimization?: string): Route[] {
    const opt = optimization || 'fastest';
    const sorted = [...routes];

    switch (opt) {
      case 'fewest_transfers':
        sorted.sort((a, b) => (a.summary.transfers ?? 0) - (b.summary.transfers ?? 0) || a.summary.duration_seconds - b.summary.duration_seconds);
        break;
      case 'earliest_departure':
        sorted.sort((a, b) => (a.summary.departure_time ?? '').localeCompare(b.summary.departure_time ?? ''));
        break;
      case 'shortest':
        sorted.sort((a, b) => a.summary.distance_meters - b.summary.distance_meters);
        break;
      case 'fastest':
      default:
        sorted.sort((a, b) => a.summary.duration_seconds - b.summary.duration_seconds);
        break;
    }

    // Preserve stable IDs: re-label after sorting
    return sorted.map((r, idx) => ({
      ...r,
      id: idx === 0 ? 'main' : `alt-${idx}`,
    }));
  }

  async getNearbyStops(origin: Coordinate, radiusMeters: number): Promise<any[]> {
    const maxResults = 20;
    const query = `query {
  nearest(
    latitude: ${origin.lat}
    longitude: ${origin.lng}
    maximumDistance: ${Math.max(1, Math.floor(radiusMeters))}
    maximumResults: ${maxResults}
  ) {
    edges {
      node {
        distance
        place {
          __typename
          ... on Quay {
            id
            name
            latitude
            longitude
          }
          ... on StopPlace {
            id
            name
            latitude
            longitude
          }
        }
      }
    }
  }
}`;

    const res = await this.http.post(`${this.otpBaseUrl}/transmodel/v3`, { query });
    if (res.data?.errors?.length) {
      const msg = res.data.errors?.[0]?.message;
      throw new Error(typeof msg === 'string' ? msg : 'Nem sikerült lekérni a közeli megállókat.');
    }

    const edges = res.data?.data?.nearest?.edges;
    if (!Array.isArray(edges)) return [];

    return edges
      .map((e: any) => e?.node)
      .filter(Boolean)
      .map((node: any) => {
        const place = node.place;
        return {
          id: place?.id,
          name: place?.name,
          lat: place?.latitude,
          lng: place?.longitude,
          distance_meters: typeof node?.distance === 'number' ? Math.round(node.distance) : undefined,
          type: place?.__typename,
        };
      })
      .filter((s: any) => typeof s.lat === 'number' && typeof s.lng === 'number');
  }

  async getStopTimes(stopId: string, timeRangeSeconds?: number): Promise<any> {
    const timeRange = typeof timeRangeSeconds === 'number' ? Math.max(60, Math.floor(timeRangeSeconds)) : 3600;
    const numberOfDepartures = 30;

    const query = `query {
  quay(id: "${String(stopId).replace(/"/g, '\\"')}") {
    id
    name
    latitude
    longitude
    estimatedCalls(timeRange: ${timeRange} numberOfDepartures: ${numberOfDepartures}) {
      expectedDepartureTime
      aimedDepartureTime
      destinationDisplay { frontText }
      serviceJourney { line { id publicCode name } }
    }
  }
}`;

    const res = await this.http.post(`${this.otpBaseUrl}/transmodel/v3`, { query });
    if (res.data?.errors?.length) {
      const msg = res.data.errors?.[0]?.message;
      throw new Error(typeof msg === 'string' ? msg : 'Nem sikerült lekérni a megálló menetrendjét.');
    }

    return res.data?.data?.quay ?? null;
  }

  private async enrichWithRealTimeData(_routes: Route[]): Promise<void> {
    // TODO: Implement BKK FUTÁR real-time API integration
    // This would fetch real-time delays and vehicle positions
    try {
      if (!this.bkkRealtimeUrl || !this.bkkApiKey) {
        return;
      }

      // Real-time enrichment logic would go here
      // For now, this is a placeholder
    } catch (error) {
      console.error('Real-time data enrichment error:', error);
      // Don't fail the whole request if real-time data is unavailable
    }
  }

  private mapOTPMode(mode: string): string {
    const normalized = String(mode || '').trim().toUpperCase();
    const modeMap: { [key: string]: string } = {
      'WALK': 'pedestrian',
      'FOOT': 'pedestrian',
      'BICYCLE': 'bike',
      'BIKE': 'bike',
      'BUS': 'transit',
      'TRAM': 'transit',
      'SUBWAY': 'transit',
      'METRO': 'transit',
      'RAIL': 'transit',
      'TRAIN': 'transit',
      'FERRY': 'transit'
    };

    return modeMap[normalized] || 'transit';
  }

  private mapTransitType(mode: string): string {
    const normalized = String(mode || '').trim().toUpperCase();
    const typeMap: { [key: string]: string } = {
      'BUS': 'bus',
      'TRAM': 'tram',
      'SUBWAY': 'metro',
      'METRO': 'metro',
      'RAIL': 'rail',
      'TRAIN': 'rail',
      'FERRY': 'ferry',
      'TROLLEYBUS': 'trolleybus'
    };

    return typeMap[normalized] || 'bus';
  }

  private humanizeOtpError(error: unknown): string {
    const fallback = 'Tömegközlekedési útvonaltervezési hiba.';

    if (axios.isAxiosError(error)) {
      const err = error as AxiosError<any>;
      const code = err.code;
      if (code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
        return `OTP (OpenTripPlanner) nem elérhető (OTP_BASE_URL=${this.otpBaseUrl}). Indítsd el az OTP szervert és ellenőrizd az OTP_BASE_URL-t.`;
      }
      const apiMessage =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.error?.message ||
        err.response?.data?.message;
      if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
        return apiMessage;
      }
      if (typeof err.message === 'string' && err.message.trim().length > 0) {
        return err.message;
      }
      return fallback;
    }

    if (error instanceof Error && error.message.trim().length > 0) {
      return error.message;
    }

    return fallback;
  }
}

export const transitService = new TransitService();
