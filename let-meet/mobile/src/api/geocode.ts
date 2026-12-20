/**
 * Geocoding API: адреса и поиск мест через бэкенд (прокси к Nominatim/OSM).
 */

import { api } from "./client";

export type ReverseResult = {
  address: string | null;
  name: string | null;
  latitude: number;
  longitude: number;
};

export type SearchPlace = {
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
};

export const geocodeApi = {
  reverse: (lat: number, lon: number) =>
    api.get<ReverseResult>(
      `/geocode/reverse?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`,
    ),

  search: (query: string, near?: { latitude: number; longitude: number }) => {
    let path = `/geocode/search?q=${encodeURIComponent(query)}`;
    if (near) {
      path += `&near_lat=${near.latitude.toFixed(6)}&near_lon=${near.longitude.toFixed(6)}`;
    }
    return api.get<SearchPlace[]>(path);
  },
};
