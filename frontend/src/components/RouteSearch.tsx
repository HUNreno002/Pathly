import { useState } from 'react';
import { Search, ArrowRightLeft, Settings, Car, Bike, PersonStanding, Train } from 'lucide-react';
import { useRouteStore } from '../store/routeStore';
import { useMutation } from '@tanstack/react-query';
import { routeApi } from '../api/route';
import LocationSearch from './LocationSearch';
import RouteOptions from './RouteOptions';
import { TransportMode } from '../types';

const transportModes: { value: TransportMode; label: string; icon: any }[] = [
  { value: 'car', label: 'Autó', icon: Car },
  { value: 'transit', label: 'Tömegk.', icon: Train },
  { value: 'bike', label: 'Kerékpár', icon: Bike },
  { value: 'pedestrian', label: 'Gyalog', icon: PersonStanding },
];

export default function RouteSearch() {
  const {
    origin,
    destination,
    mode,
    optimization,
    alternatives,
    timeType,
    dateTimeLocal,
    avoidHighways,
    avoidTolls,
    avoidFerries,
    setOrigin,
    setDestination,
    setMode,
    swapOriginDestination,
    setRoutes,
  } = useRouteStore();

  const [showOptions, setShowOptions] = useState(false);

  const calculateMutation = useMutation({
    mutationFn: routeApi.calculateRoute,
    onSuccess: (data) => {
      setRoutes(data.routes);
    },
    onError: (error: any) => {
      alert(error.response?.data?.error || 'Útvonalszámítási hiba');
    },
  });

  const handleCalculate = () => {
    if (!origin || !destination) {
      alert('Kérjük adja meg a kiindulási és célpontot');
      return;
    }

    const isoTime = dateTimeLocal ? new Date(dateTimeLocal).toISOString() : undefined;
    const timeFields =
      isoTime && timeType === 'arrive_by'
        ? { arrival_time: isoTime }
        : isoTime
          ? { departure_time: isoTime }
          : {};

    calculateMutation.mutate({
      origin,
      destination,
      mode,
      optimization,
      alternatives,
      avoid_highways: avoidHighways,
      avoid_tolls: avoidTolls,
      avoid_ferries: avoidFerries,
      ...timeFields,
    });
  };

  return (
    <div className="space-y-4">
      {/* Transport Mode Selection */}
      <div className="grid grid-cols-4 gap-2">
        {transportModes.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            onClick={() => setMode(value)}
            className={`flex flex-col items-center justify-center p-3 rounded-lg border-2 transition-all ${
              mode === value
                ? 'border-primary-600 bg-primary-50 text-primary-700'
                : 'border-gray-200 hover:border-gray-300 text-gray-600'
            }`}
            title={label}
          >
            <Icon className="w-6 h-6 mb-1" />
            <span className="text-xs font-medium">{label}</span>
          </button>
        ))}
      </div>

      {/* Location Inputs */}
      <div className="space-y-3">
        <LocationSearch
          value={origin}
          onChange={setOrigin}
          placeholder="Kiindulási pont..."
          type="origin"
        />

        <div className="flex justify-center">
          <button
            onClick={swapOriginDestination}
            className="p-2 rounded-full hover:bg-gray-100 transition-colors"
            title="Helyek felcserélése"
          >
            <ArrowRightLeft className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <LocationSearch
          value={destination}
          onChange={setDestination}
          placeholder="Célállomás..."
          type="destination"
        />
      </div>

      {/* Options Toggle */}
      <button
        onClick={() => setShowOptions(!showOptions)}
        className="flex items-center space-x-2 text-sm text-gray-700 hover:text-primary-600 transition-colors"
      >
        <Settings className="w-4 h-4" />
        <span>{showOptions ? 'Beállítások elrejtése' : 'További beállítások'}</span>
      </button>

      {showOptions && <RouteOptions />}

      {/* Calculate Button */}
      <button
        onClick={handleCalculate}
        disabled={!origin || !destination || calculateMutation.isPending}
        className="w-full btn btn-primary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Search className="w-5 h-5" />
        <span>
          {calculateMutation.isPending ? 'Számítás...' : 'Útvonal keresése'}
        </span>
      </button>
    </div>
  );
}
