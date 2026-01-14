import { create } from 'zustand';
import { Coordinate, TransportMode, OptimizationStrategy, Route } from '../types';

interface RouteState {
  origin: Coordinate | null;
  destination: Coordinate | null;
  mode: TransportMode;
  optimization: OptimizationStrategy;
  alternatives: number;
  timeType: 'depart_at' | 'arrive_by';
  dateTimeLocal: string; // yyyy-MM-ddTHH:mm (local time)
  avoidHighways: boolean;
  avoidTolls: boolean;
  avoidFerries: boolean;
  selectedRoute: Route | null;
  selectedLegIndex: number | null;
  selectedStepIndex: number | null;
  routes: Route[];
  setOrigin: (origin: Coordinate | null) => void;
  setDestination: (destination: Coordinate | null) => void;
  setMode: (mode: TransportMode) => void;
  setOptimization: (optimization: OptimizationStrategy) => void;
  setAlternatives: (alternatives: number) => void;
  setTimeType: (timeType: 'depart_at' | 'arrive_by') => void;
  setDateTimeLocal: (dateTimeLocal: string) => void;
  setAvoidHighways: (avoid: boolean) => void;
  setAvoidTolls: (avoid: boolean) => void;
  setAvoidFerries: (avoid: boolean) => void;
  setSelectedRoute: (route: Route | null) => void;
  setSelectedLegIndex: (index: number | null) => void;
  setSelectedStepIndex: (index: number | null) => void;
  setRoutes: (routes: Route[]) => void;
  swapOriginDestination: () => void;
  reset: () => void;
}

export const useRouteStore = create<RouteState>((set) => ({
  origin: null,
  destination: null,
  mode: 'car',
  optimization: 'fastest',
  alternatives: 2,
  timeType: 'depart_at',
  dateTimeLocal: '',
  avoidHighways: false,
  avoidTolls: false,
  avoidFerries: false,
  selectedRoute: null,
  selectedLegIndex: null,
  selectedStepIndex: null,
  routes: [],
  setOrigin: (origin) => set({ origin }),
  setDestination: (destination) => set({ destination }),
  setMode: (mode) => set({ mode }),
  setOptimization: (optimization) => set({ optimization }),
  setAlternatives: (alternatives) => set({ alternatives }),
  setTimeType: (timeType) => set({ timeType }),
  setDateTimeLocal: (dateTimeLocal) => set({ dateTimeLocal }),
  setAvoidHighways: (avoidHighways) => set({ avoidHighways }),
  setAvoidTolls: (avoidTolls) => set({ avoidTolls }),
  setAvoidFerries: (avoidFerries) => set({ avoidFerries }),
  setSelectedRoute: (selectedRoute) => set({ selectedRoute, selectedLegIndex: null, selectedStepIndex: null }),
  setSelectedLegIndex: (selectedLegIndex) => set({ selectedLegIndex }),
  setSelectedStepIndex: (selectedStepIndex) => set({ selectedStepIndex }),
  setRoutes: (routes) => set({ routes, selectedRoute: routes[0] || null, selectedLegIndex: null, selectedStepIndex: null }),
  swapOriginDestination: () =>
    set((state) => ({ origin: state.destination, destination: state.origin })),
  reset: () =>
    set({
      origin: null,
      destination: null,
      selectedRoute: null,
      selectedLegIndex: null,
      selectedStepIndex: null,
      routes: [],
    }),
}));
