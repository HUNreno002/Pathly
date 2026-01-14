import { useState, useEffect, useRef } from 'react';
import { MapPin, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { geocodingApi } from '../api/geocoding';
import { Coordinate } from '../types';

interface LocationSearchProps {
  value: Coordinate | null;
  onChange: (location: Coordinate | null) => void;
  placeholder: string;
  type: 'origin' | 'destination';
}

export default function LocationSearch({ value, onChange, placeholder, type }: LocationSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (value?.address) {
      setSearchQuery(value.address);
    }
  }, [value]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['geocoding', debouncedQuery],
    queryFn: () => geocodingApi.search(debouncedQuery),
    enabled: debouncedQuery.length >= 3,
  });

  const handleSelect = (result: any) => {
    onChange({
      lat: result.lat,
      lng: result.lng,
      address: result.display_name,
    });
    setSearchQuery(result.display_name);
    setShowResults(false);
  };

  const handleClear = () => {
    onChange(null);
    setSearchQuery('');
    setShowResults(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <MapPin className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
          type === 'origin' ? 'text-green-600' : 'text-red-600'
        }`} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          placeholder={placeholder}
          className="input pl-10 pr-10"
        />
        {value && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {showResults && searchQuery.length >= 3 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-center text-gray-600">Keresés...</div>
          ) : data?.results && data.results.length > 0 ? (
            <ul>
              {data.results.map((result, index) => (
                <li key={index}>
                  <button
                    onClick={() => handleSelect(result)}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-0 transition-colors"
                  >
                    <div className="flex items-start space-x-2">
                      <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {result.display_name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {result.address.city || result.address.county}
                        </p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 text-center text-gray-600">Nincs találat</div>
          )}
        </div>
      )}
    </div>
  );
}
