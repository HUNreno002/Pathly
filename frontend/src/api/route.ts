import api from '../lib/api';
import { RouteRequest, RouteResponse } from '../types';

export const routeApi = {
  async calculateRoute(request: RouteRequest): Promise<RouteResponse> {
    const response = await api.post('/routes/calculate', request);
    return response.data;
  },

  async getSearchHistory(limit?: number) {
    const response = await api.get('/routes/history', {
      params: { limit },
    });
    return response.data;
  },

  async clearSearchHistory() {
    const response = await api.delete('/routes/history');
    return response.data;
  },
};
