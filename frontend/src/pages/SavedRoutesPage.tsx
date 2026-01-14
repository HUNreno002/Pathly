import { useQuery } from '@tanstack/react-query';
import { Trash2, MapPin } from 'lucide-react';
import { savedRouteApi } from '../api/savedRoute';
import { useRouteStore } from '../store/routeStore';
import { useNavigate } from 'react-router-dom';
import { SavedRoute } from '../types';

export default function SavedRoutesPage() {
  const navigate = useNavigate();
  const { setOrigin, setDestination, setMode } = useRouteStore();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['savedRoutes'],
    queryFn: () => savedRouteApi.getAll(),
  });

  const handleDelete = async (id: number) => {
    if (confirm('Biztosan törölni szeretné ezt az útvonalat?')) {
      try {
        await savedRouteApi.delete(id);
        refetch();
      } catch (error) {
        console.error('Delete error:', error);
      }
    }
  };

  const handleLoad = (route: SavedRoute) => {
    setOrigin({
      lat: route.origin_lat,
      lng: route.origin_lng,
      address: route.origin_address,
    });
    setDestination({
      lat: route.destination_lat,
      lng: route.destination_lng,
      address: route.destination_address,
    });
    setMode(route.mode);
    navigate('/');
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <p className="text-center text-gray-600">Betöltés...</p>
      </div>
    );
  }

  const routes = data?.routes || [];

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Mentett útvonalak</h1>

      {routes.length === 0 ? (
        <div className="text-center py-12">
          <MapPin className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 text-lg">Még nincs mentett útvonala</p>
          <a href="/" className="btn btn-primary mt-4 inline-block">
            Útvonal tervezése
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {routes.map((route) => (
            <div key={route.id} className="card hover:shadow-lg transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-semibold text-gray-900">{route.name}</h3>
                <button
                  onClick={() => handleDelete(route.id)}
                  className="text-red-500 hover:text-red-700 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-start space-x-2">
                  <div className="w-3 h-3 rounded-full bg-green-500 mt-1" />
                  <div className="flex-1">
                    <p className="text-sm text-gray-600">Kiindulás:</p>
                    <p className="text-sm font-medium text-gray-900">
                      {route.origin_address || `${route.origin_lat.toFixed(4)}, ${route.origin_lng.toFixed(4)}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-2">
                  <div className="w-3 h-3 rounded-full bg-red-500 mt-1" />
                  <div className="flex-1">
                    <p className="text-sm text-gray-600">Célállomás:</p>
                    <p className="text-sm font-medium text-gray-900">
                      {route.destination_address || `${route.destination_lat.toFixed(4)}, ${route.destination_lng.toFixed(4)}`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 capitalize">{route.mode}</span>
                <button
                  onClick={() => handleLoad(route)}
                  className="btn btn-primary text-sm"
                >
                  Betöltés
                </button>
              </div>

              <p className="text-xs text-gray-500 mt-3">
                Mentve: {new Date(route.created_at).toLocaleDateString('hu-HU')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
