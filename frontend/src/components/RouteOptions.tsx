import { useRouteStore } from '../store/routeStore';
import { OptimizationStrategy } from '../types';

const optimizationOptions: { value: OptimizationStrategy; label: string }[] = [
  { value: 'fastest', label: 'Leggyorsabb' },
  { value: 'shortest', label: 'Legrövidebb' },
  { value: 'fewest_transfers', label: 'Legkevesebb átszállás' },
  { value: 'earliest_departure', label: 'Legkorábbi indulás' },
];

export default function RouteOptions() {
  const {
    mode,
    optimization,
    alternatives,
    timeType,
    dateTimeLocal,
    avoidHighways,
    avoidTolls,
    avoidFerries,
    setOptimization,
    setAlternatives,
    setTimeType,
    setDateTimeLocal,
    setAvoidHighways,
    setAvoidTolls,
    setAvoidFerries,
  } = useRouteStore();

  const showCarOptions = mode === 'car';
  const showTransitOptions = mode === 'transit';
  const showAlternativesOption = mode !== 'transit';

  const toDateTimeLocalValue = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const yyyy = d.getFullYear();
    const mm = pad(d.getMonth() + 1);
    const dd = pad(d.getDate());
    const hh = pad(d.getHours());
    const mi = pad(d.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
  };

  return (
    <div className="card bg-gray-50 space-y-4">
      <h3 className="font-semibold text-gray-900">Útvonal beállítások</h3>

      {/* Optimization Strategy */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Optimalizálás
        </label>
        <select
          value={optimization}
          onChange={(e) => setOptimization(e.target.value as OptimizationStrategy)}
          className="input"
        >
          {optimizationOptions.map((opt) => {
            // Show only relevant options for transit
            if (showTransitOptions && opt.value === 'shortest') return null;
            if (!showTransitOptions && (opt.value === 'fewest_transfers' || opt.value === 'earliest_departure')) return null;
            
            return (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            );
          })}
        </select>
      </div>

      {/* Alternatives */}
      {showAlternativesOption && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Alternatív útvonalak
          </label>
          <select
            value={alternatives}
            onChange={(e) => setAlternatives(parseInt(e.target.value, 10))}
            className="input"
          >
            <option value={0}>0 (csak a fő útvonal)</option>
            <option value={1}>1 alternatíva</option>
            <option value={2}>2 alternatíva</option>
            <option value={3}>3 alternatíva</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">
            Valhalla nem mindig tud alternatívát adni minden esetben.
          </p>
        </div>
      )}

      {/* Transit time options */}
      {showTransitOptions && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            Idő (tömegközlekedés)
          </label>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={timeType}
              onChange={(e) => setTimeType(e.target.value as any)}
              className="input"
            >
              <option value="depart_at">Indulás ekkor</option>
              <option value="arrive_by">Érkezés ekkor</option>
            </select>

            <input
              type="datetime-local"
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
              className="input"
            />
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Ha üresen hagyod, a rendszer az aktuális idővel tervez.
            </p>
            <button
              type="button"
              onClick={() => setDateTimeLocal(toDateTimeLocalValue(new Date()))}
              className="text-xs text-primary-700 hover:text-primary-800"
            >
              Most
            </button>
          </div>
        </div>
      )}

      {/* Car specific options - fastest/shortest optimalizációnál */}
      {showCarOptions && (optimization === 'fastest' || optimization === 'shortest') && (
        <div className="space-y-2">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={avoidHighways}
              onChange={(e) => setAvoidHighways(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Autópályák kerülése</span>
          </label>

          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={avoidTolls}
              onChange={(e) => setAvoidTolls(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Fizetős utak kerülése</span>
          </label>

          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={avoidFerries}
              onChange={(e) => setAvoidFerries(e.target.checked)}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Kompok kerülése</span>
          </label>
        </div>
      )}
    </div>
  );
}
