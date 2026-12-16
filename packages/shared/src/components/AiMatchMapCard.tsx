import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle2, MapPin, Sparkles, Store } from 'lucide-react-native';
import { BUYER_COLORS, buyerCardShadow } from '../theme';
import { FarmerMatch, Language } from '../types';
import { MapPinItem, WebMapbox3D } from './WebMapbox3D';

declare const process: { env: Record<string, string | undefined> };

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN?.trim() ?? '';

const STORE_COORDS: [number, number] = [89.398, 24.856];
const FARMER_COORDS: [number, number][] = [
  [89.3711, 24.8465],
  [89.381, 24.869],
  [89.415, 24.842],
];

type AiMatchMapCardProps = {
  lang: Language;
  farmers: FarmerMatch[];
};

/**
 * Visually animates the AI supplier matching process on a 3D map:
 * scanning nearby farms -> computing traffic-aware routes -> displaying matched farmers.
 */
export function AiMatchMapCard({ lang, farmers }: AiMatchMapCardProps) {
  const [matchedCount, setMatchedCount] = useState(0);
  const [farmerRoutes, setFarmerRoutes] = useState<[number, number][][]>([]);
  const [webFallback, setWebFallback] = useState(false);
  const [radarAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(radarAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [radarAnim]);

  useEffect(() => {
    const t1 = setTimeout(() => setMatchedCount(1), 550);
    const t2 = setTimeout(() => setMatchedCount(2), 1100);
    const t3 = setTimeout(() => setMatchedCount(farmers.length), 1650);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [farmers.length]);

  useEffect(() => {
    if (!MAPBOX_TOKEN) return;

    let cancelled = false;
    const targets = farmers.slice(0, 3);
    Promise.all(
      targets.map(async (_, idx) => {
        const origin = FARMER_COORDS[idx % FARMER_COORDS.length];
        const url =
          `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/` +
          `${origin[0]},${origin[1]};${STORE_COORDS[0]},${STORE_COORDS[1]}` +
          `?geometries=geojson&overview=simplified&access_token=${encodeURIComponent(
            MAPBOX_TOKEN
          )}`;
        try {
          const res = await fetch(url);
          const json = res.ok ? await res.json() : null;
          const coords = json?.routes?.[0]?.geometry?.coordinates;
          if (Array.isArray(coords) && coords.length >= 2) {
            return coords as [number, number][];
          }
        } catch {
          // Ignore single route failure
        }
        return [origin, STORE_COORDS] as [number, number][];
      })
    ).then((routes) => {
      if (!cancelled) setFarmerRoutes(routes);
    });

    return () => {
      cancelled = true;
    };
  }, [farmers]);

  const visibleFarmers = useMemo(
    () => farmers.slice(0, Math.min(3, matchedCount)),
    [farmers, matchedCount]
  );

  const extraPins: MapPinItem[] = useMemo(
    () =>
      visibleFarmers.map((f, idx) => ({
        id: f.id,
        coords: FARMER_COORDS[idx % FARMER_COORDS.length],
        label: lang === 'bn' ? f.nameBn : f.name,
        color: '#1D4C35',
      })),
    [visibleFarmers, lang]
  );

  const visibleRoutes = useMemo(() => {
    const base =
      farmerRoutes.length > 0
        ? farmerRoutes
        : farmers
            .slice(0, 3)
            .map((_, idx) => [
              FARMER_COORDS[idx % FARMER_COORDS.length],
              STORE_COORDS,
            ]);
    return base.slice(0, Math.min(3, matchedCount));
  }, [farmerRoutes, farmers, matchedCount]);

  const isScanning = matchedCount < farmers.length;
  const statusText = isScanning
    ? lang === 'bn'
      ? 'AI কাছের কৃষক ও ট্রাফিক রুট খুঁজছে...'
      : 'AI scanning farms & traffic routes...'
    : lang === 'bn'
      ? `${farmers.length} জন সেরা কৃষক ও রুট মিলানো হয়েছে`
      : `${farmers.length} optimal farmers matched on map`;

  const useWeb3D =
    Platform.OS === 'web' && Boolean(MAPBOX_TOKEN) && !webFallback;

  const radarScale = radarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 2.2],
  });
  const radarOpacity = radarAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.5, 0.18, 0],
  });

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.statusPill}>
          {isScanning ? (
            <Sparkles color={BUYER_COLORS.navy} size={13} strokeWidth={2.4} />
          ) : (
            <CheckCircle2 color="#16A34A" size={13} strokeWidth={2.4} />
          )}
          <Text style={styles.statusText} numberOfLines={1}>
            {statusText}
          </Text>
        </View>
      </View>

      {useWeb3D ? (
        <WebMapbox3D
          token={MAPBOX_TOKEN}
          originCoords={FARMER_COORDS[0]}
          destinationCoords={STORE_COORDS}
          originLabel=""
          destinationLabel={lang === 'bn' ? 'আপনার দোকান' : 'Your Store'}
          routeCoordinates={visibleRoutes[0] || [FARMER_COORDS[0], STORE_COORDS]}
          extraPins={extraPins}
          extraRoutes={visibleRoutes}
          progress={0.5}
          accentColor={BUYER_COLORS.navy}
          hideTruck
          onFallback={() => setWebFallback(true)}
        />
      ) : (
        <View style={styles.demoWrap}>
          <View style={styles.tiltCanvas}>
            <View style={[styles.roadH, { top: '34%' }]} />
            <View style={[styles.roadH, { top: '68%' }]} />
            <View style={[styles.roadV, { left: '32%' }]} />
            <View style={[styles.roadV, { left: '66%' }]} />

            {/* Store Center + Radar Pulse */}
            <View style={styles.storeCenter}>
              <Animated.View
                style={[
                  styles.radarRing,
                  {
                    opacity: radarOpacity,
                    transform: [{ scale: radarScale }],
                  },
                ]}
              />
              <View style={styles.storePin}>
                <Store color="#FFFFFF" size={14} strokeWidth={2.4} />
              </View>
            </View>

            {/* Matched Farmer Pins */}
            {visibleFarmers.map((farmer, idx) => {
              const positions = [
                { left: '14%', top: '20%' },
                { right: '14%', top: '22%' },
                { left: '18%', bottom: '18%' },
              ] as const;
              const pos = positions[idx % positions.length];
              return (
                <View key={farmer.id} style={[styles.farmerPinWrap, pos]}>
                  <View style={styles.farmerPin}>
                    <MapPin color="#FFFFFF" size={12} strokeWidth={2.5} />
                    <Text style={styles.farmerPinText} numberOfLines={1}>
                      {lang === 'bn' ? farmer.nameBn : farmer.name}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    gap: 10,
    ...buyerCardShadow,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BUYER_COLORS.surfaceTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  demoWrap: {
    height: 185,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#EBF0F4',
  },
  tiltCanvas: {
    flex: 1,
    position: 'relative',
    transform: [{ perspective: 720 }, { rotateX: '18deg' }],
  },
  roadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  roadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 8,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  storeCenter: {
    position: 'absolute',
    left: '50%',
    top: '52%',
    marginLeft: -18,
    marginTop: -18,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BUYER_COLORS.navy,
  },
  storePin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BUYER_COLORS.navy,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmerPinWrap: {
    position: 'absolute',
  },
  farmerPin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1D4C35',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  farmerPinText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    maxWidth: 96,
  },
});
