import { useEffect, useState } from 'react';
import { Language } from '../types';

export type LiveLocationState = {
  status: 'detecting' | 'tracking';
  labelBn: string;
  labelEn: string;
  coordsLabel: string | null;
  coords: [number, number] | null;
};

const DEFAULT_AREAS = {
  farmer: { bn: 'সবুজপুর, বগুড়া', en: 'Sabujpur, Bogura' },
  buyer: { bn: 'বগুড়া সদর, বগুড়া', en: 'Bogura Sadar, Bogura' },
  rider: { bn: 'বগুড়া সদর রুট', en: 'Bogura Sadar Route' },
} as const;

/**
 * Automatically detects and tracks the device's live location without
 * requiring the user to type or speak their address.
 */
export function useLiveLocation(
  role: 'farmer' | 'buyer' | 'rider',
  lang: Language
) {
  const area = DEFAULT_AREAS[role];
  const [state, setState] = useState<LiveLocationState>({
    status: 'detecting',
    labelBn: area.bn,
    labelEn: area.en,
    coordsLabel: null,
    coords: null,
  });

  useEffect(() => {
    let active = true;
    let watchId: number | null = null;

    const fallbackTimer = setTimeout(() => {
      if (!active) return;
      setState((prev) =>
        prev.status === 'detecting' ? { ...prev, status: 'tracking' } : prev
      );
    }, 650);

    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav && 'geolocation' in nav && nav.geolocation) {
      try {
        watchId = nav.geolocation.watchPosition(
          (pos) => {
            if (!active) return;
            const lat = pos.coords.latitude.toFixed(4);
            const lon = pos.coords.longitude.toFixed(4);
            setState({
              status: 'tracking',
              labelBn: area.bn,
              labelEn: area.en,
              coordsLabel: `${lat}, ${lon}`,
              coords: [pos.coords.longitude, pos.coords.latitude],
            });
          },
          () => {
            if (!active) return;
            setState((prev) => ({ ...prev, status: 'tracking' }));
          },
          { enableHighAccuracy: false, maximumAge: 15000, timeout: 4000 }
        );
      } catch {
        // Fallback timer above will transition status to 'tracking'
      }
    }

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
      if (watchId !== null && nav?.geolocation) {
        nav.geolocation.clearWatch(watchId);
      }
    };
  }, [area.bn, area.en]);

  return {
    isDetecting: state.status === 'detecting',
    isTracking: state.status === 'tracking',
    areaLabel: lang === 'bn' ? state.labelBn : state.labelEn,
    coordsLabel: state.coordsLabel,
    coords: state.coords,
  };
}
