import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LocateFixed, Minus, Plus } from 'lucide-react-native';

type MapboxGlInstance = {
  addControl: (ctrl: unknown, pos?: string) => void;
  on: (event: string, cb: () => void) => void;
  addSource: (id: string, source: unknown) => void;
  getSource: (id: string) => { setData: (data: unknown) => void } | undefined;
  addLayer: (layer: unknown, beforeId?: string) => void;
  getStyle: () => { layers?: { id: string; type: string; layout?: Record<string, unknown> }[] };
  setFog: (fog: unknown) => void;
  fitBounds: (bounds: [[number, number], [number, number]], opts?: unknown) => void;
  easeTo: (opts: unknown) => void;
  zoomIn: (opts?: unknown) => void;
  zoomOut: (opts?: unknown) => void;
  getPitch: () => number;
  remove: () => void;
};

type MapboxMarker = {
  setLngLat: (coords: [number, number]) => MapboxMarker;
  addTo: (map: MapboxGlInstance) => MapboxMarker;
  remove: () => void;
};

type MapboxGlGlobal = {
  accessToken: string;
  Map: new (opts: Record<string, unknown>) => MapboxGlInstance;
  Marker: new (opts?: Record<string, unknown>) => MapboxMarker;
};

declare global {
  interface Window {
    mapboxgl?: MapboxGlGlobal;
  }
}

let mapboxLoaderPromise: Promise<MapboxGlGlobal> | null = null;

function loadMapboxGl(): Promise<MapboxGlGlobal> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Mapbox GL requires a browser environment'));
  }
  if (window.mapboxgl) {
    return Promise.resolve(window.mapboxgl);
  }
  if (mapboxLoaderPromise) {
    return mapboxLoaderPromise;
  }

  mapboxLoaderPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('mapbox-gl-css')) {
      const link = document.createElement('link');
      link.id = 'mapbox-gl-css';
      link.rel = 'stylesheet';
      link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.css';
      document.head.appendChild(link);
    }

    if (!document.getElementById('mapbox-gl-keyframes')) {
      const style = document.createElement('style');
      style.id = 'mapbox-gl-keyframes';
      style.textContent = `
        @keyframes mbPulse {
          0% { transform: scale(1); opacity: 0.65; }
          70% { transform: scale(1.75); opacity: 0; }
          100% { transform: scale(1.75); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }

    const script = document.createElement('script');
    script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.js';
    script.async = true;
    script.onload = () => {
      if (window.mapboxgl) {
        resolve(window.mapboxgl);
      } else {
        reject(new Error('Mapbox GL failed to initialize'));
      }
    };
    script.onerror = () => reject(new Error('Failed to load Mapbox GL JS'));
    document.head.appendChild(script);
  });

  return mapboxLoaderPromise;
}

function interpolateAlongPath(
  coords: [number, number][],
  t: number
): [number, number] {
  if (coords.length === 0) return [0, 0];
  if (coords.length === 1) return coords[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (coords.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  if (idx >= coords.length - 1) return coords[coords.length - 1];
  const [x1, y1] = coords[idx];
  const [x2, y2] = coords[idx + 1];
  return [x1 + (x2 - x1) * frac, y1 + (y2 - y1) * frac];
}

function createPinElement(color: string, label: string) {
  const el = document.createElement('div');
  el.style.cssText = `
    display: flex;
    align-items: center;
    gap: 4px;
    background: ${color};
    color: #ffffff;
    padding: 4px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    border: 2px solid #ffffff;
    box-shadow: 0 4px 12px rgba(0,0,0,0.28);
    white-space: nowrap;
  `;
  el.textContent = label;
  return el;
}

function createTruckElement(color: string) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `
    position: relative;
    width: 34px;
    height: 34px;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  const pulse = document.createElement('div');
  pulse.style.cssText = `
    position: absolute;
    inset: 0;
    border-radius: 999px;
    background: ${color};
    animation: mbPulse 1.8s ease-out infinite;
  `;

  const core = document.createElement('div');
  core.style.cssText = `
    position: relative;
    width: 30px;
    height: 30px;
    border-radius: 999px;
    background: ${color};
    border: 2.5px solid #ffffff;
    box-shadow: 0 6px 14px rgba(0,0,0,0.32);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ffffff;
  `;
  core.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`;

  wrap.appendChild(pulse);
  wrap.appendChild(core);
  return wrap;
}

function createLiveGpsElement() {
  const wrap = document.createElement('div');
  wrap.style.cssText = `
    position: relative;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  const halo = document.createElement('div');
  halo.style.cssText = `
    position: absolute;
    inset: 0;
    border-radius: 999px;
    background: rgba(37, 99, 235, 0.35);
    animation: mbPulse 2s ease-out infinite;
  `;

  const dot = document.createElement('div');
  dot.style.cssText = `
    position: relative;
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background: #2563EB;
    border: 2.5px solid #ffffff;
    box-shadow: 0 2px 8px rgba(37, 99, 235, 0.5);
  `;

  wrap.appendChild(halo);
  wrap.appendChild(dot);
  return wrap;
}

export type TrafficSegment = {
  coordinates: [number, number][];
  color: string;
};

export type MapPinItem = {
  id: string;
  coords: [number, number];
  label: string;
  color?: string;
};

type WebMapbox3DProps = {
  token: string;
  originCoords: [number, number];
  destinationCoords: [number, number];
  originLabel: string;
  destinationLabel: string;
  routeCoordinates: [number, number][];
  trafficSegments?: TrafficSegment[];
  extraPins?: MapPinItem[];
  extraRoutes?: [number, number][][];
  riderCoords?: [number, number] | null;
  progress: number;
  accentColor: string;
  hideTruck?: boolean;
  onFallback?: () => void;
};

export function WebMapbox3D({
  token,
  originCoords,
  destinationCoords,
  originLabel,
  destinationLabel,
  routeCoordinates,
  trafficSegments,
  extraPins,
  extraRoutes,
  riderCoords,
  progress,
  accentColor,
  hideTruck = false,
  onFallback,
}: WebMapbox3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxGlInstance | null>(null);
  const truckMarkerRef = useRef<MapboxMarker | null>(null);
  const liveGpsMarkerRef = useRef<MapboxMarker | null>(null);
  const currentProgressRef = useRef<number>(progress);
  const animFrameRef = useRef<number | null>(null);
  const [is3D, setIs3D] = useState(true);

  const pathCoords = useMemo(
    () =>
      routeCoordinates.length >= 2
        ? routeCoordinates
        : [originCoords, destinationCoords],
    [routeCoordinates, originCoords, destinationCoords]
  );
  const latestPathRef = useRef<[number, number][]>(pathCoords);

  const routeGeoJson = useMemo(() => {
    if (trafficSegments && trafficSegments.length > 0) {
      return {
        type: 'FeatureCollection',
        features: trafficSegments.map((seg) => ({
          type: 'Feature',
          properties: { color: seg.color },
          geometry: { type: 'LineString', coordinates: seg.coordinates },
        })),
      };
    }
    if (extraRoutes && extraRoutes.length > 0) {
      return {
        type: 'FeatureCollection',
        features: extraRoutes.map((coords) => ({
          type: 'Feature',
          properties: { color: accentColor },
          geometry: { type: 'LineString', coordinates: coords },
        })),
      };
    }
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { color: accentColor },
          geometry: { type: 'LineString', coordinates: pathCoords },
        },
      ],
    };
  }, [trafficSegments, extraRoutes, pathCoords, accentColor]);

  const latestGeoJsonRef = useRef(routeGeoJson);
  const extraPinMarkersRef = useRef<MapboxMarker[]>([]);

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container || !token) return;

    loadMapboxGl()
      .then((mapboxgl) => {
        if (!active || !containerRef.current) return;
        mapboxgl.accessToken = token;

        const midLon = (originCoords[0] + destinationCoords[0]) / 2;
        const midLat = (originCoords[1] + destinationCoords[1]) / 2;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [midLon, midLat],
          zoom: 13.4,
          pitch: 56,
          bearing: -24,
          antialias: true,
          attributionControl: false,
        });

        mapRef.current = map;

        map.on('load', () => {
          if (!active) return;

          // Atmospheric fog for 3D depth
          try {
            map.setFog({
              color: 'rgb(220, 230, 240)',
              'high-color': 'rgb(36, 92, 223)',
              'horizon-blend': 0.04,
            });
          } catch {
            // Optional fog
          }

          // 3D Extruded Buildings layer
          try {
            const layers = map.getStyle().layers || [];
            const labelLayerId = layers.find(
              (l) => l.type === 'symbol' && l.layout?.['text-field']
            )?.id;

            map.addLayer(
              {
                id: '3d-buildings',
                source: 'composite',
                'source-layer': 'building',
                filter: ['==', 'extrude', 'true'],
                type: 'fill-extrusion',
                minzoom: 12,
                paint: {
                  'fill-extrusion-color': '#cbd5e1',
                  'fill-extrusion-height': [
                    'interpolate',
                    ['linear'],
                    ['zoom'],
                    12,
                    0,
                    12.5,
                    ['get', 'height'],
                  ],
                  'fill-extrusion-base': [
                    'interpolate',
                    ['linear'],
                    ['zoom'],
                    12,
                    0,
                    12.5,
                    ['get', 'min_height'],
                  ],
                  'fill-extrusion-opacity': 0.72,
                },
              },
              labelLayerId
            );
          } catch {
            // Ignore if composite building layer unavailable
          }

          // Route GeoJSON source & dual-layer glowing path (supports per-segment traffic colors)
          const initialPath = latestPathRef.current;
          map.addSource('route', {
            type: 'geojson',
            data: latestGeoJsonRef.current,
          });

          map.addLayer({
            id: 'route-casing',
            type: 'line',
            source: 'route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#ffffff',
              'line-width': 8,
              'line-opacity': 0.85,
            },
          });

          map.addLayer({
            id: 'route-line',
            type: 'line',
            source: 'route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': ['coalesce', ['get', 'color'], accentColor],
              'line-width': 4.5,
              'line-opacity': 0.95,
            },
          });

          // Markers
          if (originLabel) {
            new mapboxgl.Marker({
              element: createPinElement('#1D4C35', originLabel),
              anchor: 'bottom',
            })
              .setLngLat(originCoords)
              .addTo(map);
          }

          if (destinationLabel) {
            new mapboxgl.Marker({
              element: createPinElement(accentColor, destinationLabel),
              anchor: 'bottom',
            })
              .setLngLat(destinationCoords)
              .addTo(map);
          }

          if (extraPins && extraPins.length > 0) {
            extraPins.forEach((pin) => {
              const marker = new mapboxgl.Marker({
                element: createPinElement(pin.color || '#1D4C35', pin.label),
                anchor: 'bottom',
              })
                .setLngLat(pin.coords)
                .addTo(map);
              extraPinMarkersRef.current.push(marker);
            });
          }

          if (!hideTruck) {
            const initialTruck = interpolateAlongPath(
              initialPath,
              currentProgressRef.current
            );
            truckMarkerRef.current = new mapboxgl.Marker({
              element: createTruckElement(accentColor),
              anchor: 'center',
            })
              .setLngLat(initialTruck)
              .addTo(map);

            liveGpsMarkerRef.current = new mapboxgl.Marker({
              element: createLiveGpsElement(),
              anchor: 'center',
            })
              .setLngLat(riderCoords || initialTruck)
              .addTo(map);
          }

          // Smooth 3D fly-in to route bounds
          const minLon = Math.min(originCoords[0], destinationCoords[0]);
          const maxLon = Math.max(originCoords[0], destinationCoords[0]);
          const minLat = Math.min(originCoords[1], destinationCoords[1]);
          const maxLat = Math.max(originCoords[1], destinationCoords[1]);
          map.fitBounds(
            [
              [minLon, minLat],
              [maxLon, maxLat],
            ],
            {
              padding: { top: 44, bottom: 38, left: 42, right: 42 },
              pitch: 56,
              bearing: -24,
              duration: 1100,
            }
          );
        });
      })
      .catch(() => {
        if (active && onFallback) onFallback();
      });

    return () => {
      active = false;
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
      extraPinMarkersRef.current.forEach((m) => m.remove());
      extraPinMarkersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      truckMarkerRef.current = null;
      liveGpsMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, originCoords[0], originCoords[1], destinationCoords[0], destinationCoords[1], accentColor]);

  // Update route line when Directions API coordinates or traffic segments arrive
  useEffect(() => {
    latestPathRef.current = pathCoords;
    latestGeoJsonRef.current = routeGeoJson;
    const map = mapRef.current;
    if (!map) return;
    try {
      const src = map.getSource('route');
      if (src) {
        src.setData(routeGeoJson);
      }
    } catch {
      // Map still loading
    }
  }, [pathCoords, routeGeoJson]);

  // Sync extraPins dynamically (e.g. progressive AI farmer matching)
  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = typeof window !== 'undefined' ? window.mapboxgl : undefined;
    if (!map || !mapboxgl || !extraPins) return;

    extraPinMarkersRef.current.forEach((m) => m.remove());
    extraPinMarkersRef.current = extraPins.map((pin) =>
      new mapboxgl.Marker({
        element: createPinElement(pin.color || '#1D4C35', pin.label),
        anchor: 'bottom',
      })
        .setLngLat(pin.coords)
        .addTo(map)
    );
  }, [extraPins]);

  // Smoothly animate truck marker along route when progress changes
  useEffect(() => {
    const startVal = currentProgressRef.current;
    const endVal = progress;
    if (Math.abs(endVal - startVal) < 0.001) {
      if (truckMarkerRef.current) {
        truckMarkerRef.current.setLngLat(interpolateAlongPath(pathCoords, endVal));
      }
      return;
    }

    const duration = 900;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const nextP = startVal + (endVal - startVal) * eased;
      currentProgressRef.current = nextP;

      if (truckMarkerRef.current) {
        const pt = interpolateAlongPath(pathCoords, nextP);
        truckMarkerRef.current.setLngLat(pt);
        if (!riderCoords && liveGpsMarkerRef.current) {
          liveGpsMarkerRef.current.setLngLat(pt);
        }
      }

      if (elapsed < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [progress, pathCoords, riderCoords]);

  useEffect(() => {
    if (riderCoords && liveGpsMarkerRef.current) {
      liveGpsMarkerRef.current.setLngLat(riderCoords);
    }
  }, [riderCoords]);

  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    setIs3D(next);
    map.easeTo({
      pitch: next ? 56 : 0,
      bearing: next ? -24 : 0,
      duration: 650,
    });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const minLon = Math.min(originCoords[0], destinationCoords[0]);
    const maxLon = Math.max(originCoords[0], destinationCoords[0]);
    const minLat = Math.min(originCoords[1], destinationCoords[1]);
    const maxLat = Math.max(originCoords[1], destinationCoords[1]);
    map.fitBounds(
      [
        [minLon, minLat],
        [maxLon, maxLat],
      ],
      {
        padding: { top: 44, bottom: 38, left: 42, right: 42 },
        pitch: is3D ? 56 : 0,
        bearing: is3D ? -24 : 0,
        duration: 850,
      }
    );
  };

  return (
    <View style={styles.wrap}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '220px', borderRadius: 16 }}
      />

      {/* Interactive 3D & Zoom Controls */}
      <View style={styles.controlsCol}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.ctrlBtn,
            is3D && { backgroundColor: accentColor, borderColor: accentColor },
          ]}
          onPress={handleToggle3D}
        >
          <Text style={[styles.ctrl3dText, is3D && { color: '#FFFFFF' }]}>
            {is3D ? '3D' : '2D'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.ctrlBtn}
          onPress={() => mapRef.current?.zoomIn({ duration: 280 })}
        >
          <Plus color="#0F172A" size={14} strokeWidth={2.5} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.ctrlBtn}
          onPress={() => mapRef.current?.zoomOut({ duration: 280 })}
        >
          <Minus color="#0F172A" size={14} strokeWidth={2.5} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.ctrlBtn}
          onPress={handleRecenter}
        >
          <LocateFixed color="#0F172A" size={14} strokeWidth={2.3} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E8EFF4',
  },
  controlsCol: {
    position: 'absolute',
    top: 10,
    right: 10,
    gap: 6,
    zIndex: 10,
  },
  ctrlBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrl3dText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F172A',
  },
});
