import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useRouteStore } from '../store/routeStore';

// Fix for default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const originIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const destinationIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

function MapUpdater() {
  const map = useMap();
  const { origin, destination, selectedRoute } = useRouteStore();

  useEffect(() => {
    if (selectedRoute && selectedRoute.geometry.coordinates.length > 0) {
      const bounds = L.latLngBounds(
        selectedRoute.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      );
      map.fitBounds(bounds, { padding: [50, 50] });
    } else if (origin && destination) {
      const bounds = L.latLngBounds([
        [origin.lat, origin.lng],
        [destination.lat, destination.lng]
      ]);
      map.fitBounds(bounds, { padding: [50, 50] });
    } else if (origin) {
      map.setView([origin.lat, origin.lng], 13);
    } else if (destination) {
      map.setView([destination.lat, destination.lng], 13);
    }
  }, [origin, destination, selectedRoute, map]);

  return null;
}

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

function getLegColor(leg: any): string {
  if (leg?.mode === 'pedestrian') return '#6b7280';
  if (leg?.mode === 'bike') return '#22c55e';
  if (leg?.mode === 'car') return '#0ea5e9';
  if (leg?.mode === 'transit') {
    // Prefer line color if present, otherwise fallback by transit type
    const lineColor = leg?.transit_details?.line?.color;
    if (typeof lineColor === 'string' && lineColor.trim().length > 0) return lineColor;
    return getTransitTypeColor(leg?.transit_details?.line?.type);
  }
  return '#0ea5e9';
}

export default function MapView() {
  const { origin, destination, selectedRoute, selectedLegIndex, selectedStepIndex } = useRouteStore();

  // Center of Hungary as default
  const defaultCenter: [number, number] = [47.1625, 19.5033];

  return (
    <MapContainer
      center={defaultCenter}
      zoom={7}
      style={{ height: '100%', width: '100%' }}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapUpdater />

      {/* Origin Marker */}
      {origin && (
        <Marker position={[origin.lat, origin.lng]} icon={originIcon}>
          <Popup>
            <div>
              <strong>Kiindulás</strong>
              <p className="text-sm">{origin.address || `${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}`}</p>
            </div>
          </Popup>
        </Marker>
      )}

      {/* Destination Marker */}
      {destination && (
        <Marker position={[destination.lat, destination.lng]} icon={destinationIcon}>
          <Popup>
            <div>
              <strong>Célállomás</strong>
              <p className="text-sm">{destination.address || `${destination.lat.toFixed(4)}, ${destination.lng.toFixed(4)}`}</p>
            </div>
          </Popup>
        </Marker>
      )}

      {/* Route Polyline */}
      {selectedRoute && selectedRoute.geometry.coordinates.length > 0 && (
        <>
          {/* If legs have per-leg geometry (transit), render colored segments */}
          {Array.isArray(selectedRoute.legs) && selectedRoute.legs.some((l: any) => l?.geometry?.coordinates?.length > 1) ? (
            <>
              {selectedRoute.legs.map((leg: any, idx: number) => {
                const coords = leg?.geometry?.coordinates;
                if (!Array.isArray(coords) || coords.length < 2) return null;

                const isSelected = selectedLegIndex === idx;
                return (
                  <Polyline
                    key={`leg-${idx}`}
                    positions={coords.map(([lng, lat]: [number, number]) => [lat, lng])}
                    color={getLegColor(leg)}
                    weight={isSelected ? 7 : 5}
                    opacity={isSelected ? 0.95 : 0.55}
                  />
                );
              })}

              {/* Selected step highlight (only if step has geometry) */}
              {(() => {
                if (selectedLegIndex == null || selectedStepIndex == null) return null;
                const step = selectedRoute.legs?.[selectedLegIndex]?.steps?.[selectedStepIndex];
                const stepCoords = step?.geometry?.coordinates;
                if (!Array.isArray(stepCoords) || stepCoords.length < 2) return null;

                return (
                  <Polyline
                    key={`step-${selectedLegIndex}-${selectedStepIndex}`}
                    positions={stepCoords.map(([lng, lat]: [number, number]) => [lat, lng])}
                    color="#111827"
                    weight={8}
                    opacity={0.9}
                  />
                );
              })()}
            </>
          ) : (
            <Polyline
              positions={selectedRoute.geometry.coordinates.map(([lng, lat]) => [lat, lng])}
              color="#0ea5e9"
              weight={5}
              opacity={0.7}
            />
          )}
        </>
      )}
    </MapContainer>
  );
}
