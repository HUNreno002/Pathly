import axios from 'axios';
import { GeocodingResult } from '../types';

export class GeocodingService {
  private nominatimBaseUrl: string;

  constructor() {
    this.nominatimBaseUrl = process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org';
  }

  async geocode(query: string, countryCode: string = 'hu'): Promise<GeocodingResult[]> {
    try {
      const response = await axios.get(`${this.nominatimBaseUrl}/search`, {
        params: {
          q: query,
          format: 'json',
          addressdetails: 1,
          countrycodes: countryCode,
          limit: 10,
          'accept-language': 'hu'
        },
        headers: {
          'User-Agent': 'PathlyHungary/1.0'
        }
      });

      return response.data.map((item: any) => ({
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        display_name: item.display_name,
        address: {
          house_number: item.address.house_number,
          road: item.address.road,
          suburb: item.address.suburb,
          city: item.address.city || item.address.town || item.address.village,
          county: item.address.county,
          state: item.address.state,
          postcode: item.address.postcode,
          country: item.address.country
        },
        type: item.type,
        importance: item.importance
      }));
    } catch (error) {
      console.error('Geocoding error:', error);
      throw new Error('Geocoding failed');
    }
  }

  async reverseGeocode(lat: number, lng: number): Promise<GeocodingResult> {
    try {
      const response = await axios.get(`${this.nominatimBaseUrl}/reverse`, {
        params: {
          lat,
          lon: lng,
          format: 'json',
          addressdetails: 1,
          'accept-language': 'hu'
        },
        headers: {
          'User-Agent': 'PathlyHungary/1.0'
        }
      });

      return {
        lat: parseFloat(response.data.lat),
        lng: parseFloat(response.data.lon),
        display_name: response.data.display_name,
        address: {
          house_number: response.data.address.house_number,
          road: response.data.address.road,
          suburb: response.data.address.suburb,
          city: response.data.address.city || response.data.address.town || response.data.address.village,
          county: response.data.address.county,
          state: response.data.address.state,
          postcode: response.data.address.postcode,
          country: response.data.address.country
        },
        type: response.data.type,
        importance: response.data.importance
      };
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      throw new Error('Reverse geocoding failed');
    }
  }
}

export const geocodingService = new GeocodingService();
