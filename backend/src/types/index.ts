export interface User {
  id: number;
  email: string;
  password_hash: string;
  name?: string;
  created_at: string;
  updated_at: string;
}

export interface SavedRoute {
  id: number;
  user_id: number;
  name: string;
  origin_lat: number;
  origin_lng: number;
  origin_address?: string;
  destination_lat: number;
  destination_lng: number;
  destination_address?: string;
  mode: TransportMode;
  preferences?: string;
  route_data?: string;
  created_at: string;
}

export interface UserPreferences {
  id: number;
  user_id: number;
  avoid_highways: boolean;
  avoid_tolls: boolean;
  avoid_ferries: boolean;
  vehicle_type: VehicleType;
  vehicle_height?: number;
  vehicle_weight?: number;
  vehicle_axle_weight?: number;
  default_mode: TransportMode;
  created_at: string;
  updated_at: string;
}

export type TransportMode = 'car' | 'bike' | 'pedestrian' | 'transit' | 'motorcycle' | 'scooter';
export type VehicleType = 'car' | 'truck' | 'van' | 'motorcycle';
export type OptimizationStrategy = 'fastest' | 'shortest' | 'fewest_transfers' | 'earliest_departure';

export interface RouteRequest {
  origin: Coordinate;
  destination: Coordinate;
  mode: TransportMode;
  departure_time?: string;
  arrival_time?: string;
  optimization?: OptimizationStrategy;
  alternatives?: number;
  avoid_highways?: boolean;
  avoid_tolls?: boolean;
  avoid_ferries?: boolean;
  vehicle_height?: number;
  vehicle_weight?: number;
  vehicle_axle_weight?: number;
}

export interface Coordinate {
  lat: number;
  lng: number;
  address?: string;
}

export interface RouteResponse {
  routes: Route[];
  metadata: {
    request_time: string;
    processing_time_ms: number;
    origin: Coordinate;
    destination: Coordinate;
    mode: TransportMode;
  };
}

export interface Route {
  id: string;
  summary: RouteSummary;
  geometry: RouteGeometry;
  legs: RouteLeg[];
  optimization_type: OptimizationStrategy;
}

export interface RouteSummary {
  distance_meters: number;
  duration_seconds: number;
  departure_time?: string;
  arrival_time?: string;
  transfers?: number;
  fare?: Fare;
}

export interface RouteGeometry {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface RouteLeg {
  mode: TransportMode;
  distance_meters: number;
  duration_seconds: number;
  departure_time?: string;
  arrival_time?: string;
  geometry?: RouteGeometry;
  from: Location;
  to: Location;
  steps?: RouteStep[];
  transit_details?: TransitDetails;
}

export interface Location {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
}

export interface RouteStep {
  instruction: string;
  distance_meters: number;
  duration_seconds: number;
  geometry: RouteGeometry;
  maneuver?: string;
  street_name?: string;
}

export interface TransitDetails {
  line: TransitLine;
  headsign: string;
  stops_count: number;
  departure_stop: TransitStop;
  arrival_stop: TransitStop;
  real_time?: boolean;
  delay_seconds?: number;
}

export interface TransitLine {
  id: string;
  short_name: string;
  long_name?: string;
  type: TransitType;
  color?: string;
  text_color?: string;
  agency: TransitAgency;
}

export type TransitType = 'tram' | 'metro' | 'rail' | 'bus' | 'ferry' | 'cable_car' | 'gondola' | 'funicular' | 'trolleybus';

export interface TransitAgency {
  id: string;
  name: string;
  url?: string;
}

export interface TransitStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  platform?: string;
}

export interface Fare {
  currency: string;
  amount: number;
  components?: FareComponent[];
}

export interface FareComponent {
  agency: string;
  amount: number;
  description?: string;
}

export interface GeocodingResult {
  lat: number;
  lng: number;
  display_name: string;
  address: Address;
  type: string;
  importance: number;
}

export interface Address {
  house_number?: string;
  road?: string;
  suburb?: string;
  city?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country: string;
}
