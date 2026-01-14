import api from '../lib/api';
import { SavedRoute } from '../types';

export interface SaveRouteData {
  name: string;
  origin_lat: number;
  origin_lng: number;
  origin_address?: string;
  destination_lat: number;
  destination_lng: number;
  destination_address?: string;
  mode: string;
  preferences?: any;
  route_data?: any;
}

export const savedRouteApi = {
  async getAll(): Promise<{ routes: SavedRoute[] }> {
    const response = await api.get('/saved-routes');
    return response.data;
  },

  async getOne(id: number): Promise<{ route: SavedRoute }> {
    const response = await api.get(`/saved-routes/${id}`);
    return response.data;
  },

  async save(data: SaveRouteData): Promise<{ message: string; id: number }> {
    const response = await api.post('/saved-routes', data);
    return response.data;
  },

  async update(id: number, data: Partial<SaveRouteData>): Promise<{ message: string }> {
    const response = await api.put(`/saved-routes/${id}`, data);
    return response.data;
  },

  async delete(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/saved-routes/${id}`);
    return response.data;
  },
};
