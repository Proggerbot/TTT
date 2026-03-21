import { create } from 'zustand';
import * as Location from 'expo-location';

interface LocationState {
  latitude: number | null;
  longitude: number | null;
  cityName: string | null;
  loading: boolean;
  error: string | null;
  fetchLocation: () => Promise<void>;
}

export const useLocationStore = create<LocationState>((set, get) => ({
  latitude: null,
  longitude: null,
  cityName: null,
  loading: false,
  error: null,

  fetchLocation: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        set({ loading: false, error: 'Нет доступа к геолокации' });
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const lat = location.coords.latitude;
      const lng = location.coords.longitude;

      set({ latitude: lat, longitude: lng });

      // Reverse geocode
      try {
        const [address] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (address) {
          const parts: string[] = [];
          if (address.district) parts.push(address.district);
          else if (address.subregion) parts.push(address.subregion);
          if (address.city) parts.push(address.city);
          set({ cityName: parts.join(', ') || address.city || 'Определено' });
        }
      } catch (_) {}
    } catch (error) {
      console.log('Location error:', error);
      set({ error: 'Не удалось определить' });
    } finally {
      set({ loading: false });
    }
  },
}));
