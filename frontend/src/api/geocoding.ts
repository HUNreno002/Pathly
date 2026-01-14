import api from '../lib/api';
import { GeocodingResult } from '../types';

export const geocodingApi = {
  async search(query: string): Promise<{ results: GeocodingResult[] }> {
    const response = await api.get('/geocoding/search', {
      params: { q: query },
    });
    return response.data;
  },

  async reverseGeocode(lat: number, lng: number): Promise<{ result: GeocodingResult }> {
    const response = await api.get('/geocoding/reverse', {
      params: { lat, lng },
    });
    return response.data;
  },
};
