import { useState } from 'react';
import { Clock, Navigation, Save, ChevronDown, ChevronUp } from 'lucide-react';
import { useRouteStore } from '../store/routeStore';
import { useAuthStore } from '../store/authStore';
import { Route } from '../types';
import { useMutation } from '@tanstack/react-query';
import { savedRouteApi } from '../api/savedRoute';

function getTransitTypeColor(type?: string): string {
  switch (String(type || '').toLowerCase()) {
    case 'metro':
    case 'subway':
      return '#2563eb';
    case 'tram':
      return '#ef4444';
    case 'rail':
    case 'train':
      return '#16a34a';
    case 'bus':
      return '#f59e0b';
    case 'trolleybus':
      return '#a855f7';
    case 'ferry':
      return '#06b6d4';
    default:
      return '#0ea5e9';
  }
}

function getLegSwatchColor(leg: any): string {
  if (leg?.mode === 'pedestrian') return '#6b7280';
  if (leg?.mode === 'bike') return '#22c55e';
  if (leg?.mode === 'car') return '#0ea5e9';
  if (leg?.mode === 'transit') {
    const lineColor = leg?.transit_details?.line?.color;
    if (typeof lineColor === 'string' && lineColor.trim().length > 0) return lineColor;
    return getTransitTypeColor(leg?.transit_details?.line?.type);
  }
  return '#0ea5e9';
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}ó ${minutes}p`;
  }
  return `${minutes}p`;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters.toFixed(0)} m`;
}

function RouteCard({ route, isSelected, onClick }: { route: Route; isSelected: boolean; onClick: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const { selectedLegIndex, selectedStepIndex, setSelectedLegIndex, setSelectedStepIndex } = useRouteStore();

  const routeLabel =
    route.id === 'main'
      ? 'Fő útvonal'
      : route.id.startsWith('alt-')
        ? `Alternatíva ${route.id.replace('alt-', '')}`
        : route.id;

  return (
    <div
      className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
        isSelected ? 'border-primary-600 bg-primary-50' : 'border-gray-200 hover:border-gray-300'
      }`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="text-xs font-medium text-gray-600 mb-2">
            {routeLabel}
          </div>
          <div className="flex items-center space-x-2 mb-1">
            <Clock className="w-4 h-4 text-gray-600" />
            <span className="font-semibold text-gray-900">
              {formatDuration(route.summary.duration_seconds)}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <Navigation className="w-4 h-4 text-gray-600" />
            <span className="text-sm text-gray-600">
              {formatDistance(route.summary.distance_meters)}
            </span>
          </div>
        </div>

        {route.summary.transfers !== undefined && (
          <div className="text-sm text-gray-600">
            {route.summary.transfers} átszállás
          </div>
        )}
      </div>

      {route.summary.departure_time && route.summary.arrival_time && (
        <div className="text-xs text-gray-600 mb-3">
          Indulás: {new Date(route.summary.departure_time).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
          {' → '}
          Érkezés: {new Date(route.summary.arrival_time).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
        </div>
      )}

      {/* Route legs summary */}
      {route.legs.length > 0 && (
        <div className="border-t border-gray-200 pt-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="flex items-center justify-between w-full text-sm text-gray-700 hover:text-primary-600"
          >
            <span className="font-medium">Részletek</span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {expanded && (
            <div className="mt-3 space-y-2">
              {route.legs && route.legs.map((leg, index) => (
                <div
                  key={index}
                  className={`text-sm border-l-2 pl-3 py-1 cursor-pointer transition-colors ${
                    isSelected && selectedLegIndex === index ? 'border-primary-600 bg-white/60' : 'border-gray-300'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isSelected) onClick();
                    setSelectedLegIndex(index);
                    setSelectedStepIndex(null);
                  }}
                  title="Kiemelés a térképen"
                >
                  {leg.transit_details ? (
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: getLegSwatchColor(leg) }}
                        />
                        <div className="font-medium" style={{ color: leg.transit_details.line.color || '#000' }}>
                          {leg.transit_details.line.short_name} → {leg.transit_details.headsign}
                        </div>
                      </div>
                      <div className="text-xs text-gray-600">
                        {leg.transit_details.departure_stop.name} → {leg.transit_details.arrival_stop.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {formatDuration(leg.duration_seconds)} ({leg.transit_details.stops_count} megálló)
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: getLegSwatchColor(leg) }}
                        />
                        <div className="font-medium capitalize">
                          {leg.mode === 'pedestrian' ? 'Gyalogos' : 
                           leg.mode === 'bike' ? 'Kerékpár' :
                           leg.mode === 'car' ? 'Autó' : leg.mode}
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">
                        {formatDistance(leg.distance_meters)} • {formatDuration(leg.duration_seconds)}
                      </div>
                      {leg.steps && leg.steps.length > 0 && (
                        <div className="mt-1 space-y-1 pl-2 border-l border-gray-200">
                          {leg.steps.map((step, stepIdx) => (
                            <div
                              key={stepIdx}
                              className={`text-xs text-gray-700 cursor-pointer rounded px-1 py-0.5 ${
                                isSelected && selectedLegIndex === index && selectedStepIndex === stepIdx ? 'bg-primary-50' : ''
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isSelected) onClick();
                                setSelectedLegIndex(index);
                                setSelectedStepIndex(stepIdx);
                              }}
                              title="Lépés kiemelése a térképen"
                            >
                              {step.maneuver && (
                                <span className="font-medium text-primary-600 mr-1">
                                  {step.maneuver}:
                                </span>
                              )}
                              {step.instruction}
                              {step.street_name && (
                                <span className="text-gray-500"> - {step.street_name}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RouteResults() {
  const { routes, selectedRoute, setSelectedRoute, origin, destination, mode, alternatives } = useRouteStore();
  const { isAuthenticated } = useAuthStore();
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: savedRouteApi.save,
    onSuccess: () => {
      setSaveStatus('Útvonal sikeresen mentve!');
      setShowSaveDialog(false);
      setRouteName('');
      setTimeout(() => setSaveStatus(null), 1500);
    },
    onError: (error: any) => {
      const message = error.response?.data?.error || 'Mentési hiba';
      setSaveStatus(message);
    },
  });

  const handleSave = () => {
    if (!origin || !destination || !selectedRoute) return;

    if (!routeName.trim()) {
      alert('Kérjük adjon nevet az útvonalnak!');
      return;
    }

    setSaveStatus(null);
    saveMutation.mutate({
      name: routeName,
      origin_lat: origin.lat,
      origin_lng: origin.lng,
      origin_address: origin.address,
      destination_lat: destination.lat,
      destination_lng: destination.lng,
      destination_address: destination.address,
      mode,
    });
  };

  if (routes.length === 0) {
    return null;
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {routes.length} útvonal találat
          </h2>
          <div className="text-xs text-gray-500 mt-1">
            Kért alternatívák: {alternatives} • Kapott útvonalak: {routes.length}
          </div>
        </div>

        {isAuthenticated && selectedRoute && (
          <button
            onClick={() => setShowSaveDialog(true)}
            className="btn btn-outline text-sm flex items-center space-x-1"
          >
            <Save className="w-4 h-4" />
            <span>Mentés</span>
          </button>
        )}
      </div>

      <div className="space-y-3">
        {routes.map((route) => (
          <RouteCard
            key={route.id}
            route={route}
            isSelected={selectedRoute?.id === route.id}
            onClick={() => setSelectedRoute(route)}
          />
        ))}
      </div>

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[10000] p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full relative z-[10001]">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              Útvonal mentése
            </h3>

            {saveStatus && (
              <div className="mb-4 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded p-3">
                {saveStatus}
              </div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Útvonal neve
              </label>
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="pl. Otthonról munkába"
                className="input"
                autoFocus
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowSaveDialog(false);
                  setSaveStatus(null);
                }}
                className="flex-1 btn btn-secondary"
              >
                Mégse
              </button>
              <button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="flex-1 btn btn-primary disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Mentés...' : 'Mentés'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
