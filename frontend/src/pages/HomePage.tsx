import RouteSearch from '../components/RouteSearch';
import MapView from '../components/MapView';
import RouteResults from '../components/RouteResults';
import { useRouteStore } from '../store/routeStore';

export default function HomePage() {
  const { routes } = useRouteStore();

  return (
    <div className="h-[calc(100vh-4rem)] flex">
      {/* Sidebar */}
      <div className="w-96 bg-white border-r border-gray-200 overflow-y-auto flex flex-col">
        <div className="p-4">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Útvonaltervezés
          </h1>
          <RouteSearch />
        </div>

        {routes.length > 0 && (
          <div className="flex-1 border-t border-gray-200">
            <RouteResults />
          </div>
        )}
      </div>

      {/* Map */}
      <div className="flex-1">
        <MapView />
      </div>
    </div>
  );
}
