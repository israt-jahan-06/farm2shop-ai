import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Truck,
  Volume2,
} from 'lucide-react-native';
import { buyerCardShadow } from '../theme';
import { Language } from '../types';
import { TrafficSegment, WebMapbox3D } from './WebMapbox3D';

declare const process: { env: Record<string, string | undefined> };

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN?.trim() ?? '';

type TrafficLevel = 'low' | 'moderate' | 'heavy' | 'severe';

const CONGESTION_COLORS: Record<string, string> = {
  low: '#16A34A',
  moderate: '#F59E0B',
  heavy: '#EA580C',
  severe: '#DC2626',
};

function buildTrafficSegments(
  coords: [number, number][],
  congestion: string[],
  fallbackColor: string
): { segments: TrafficSegment[]; overall: TrafficLevel } {
  const segments: TrafficSegment[] = [];
  const counts: Record<TrafficLevel, number> = {
    low: 0,
    moderate: 0,
    heavy: 0,
    severe: 0,
  };

  for (let i = 0; i < coords.length - 1; i++) {
    const level = congestion[i] ?? 'low';
    const color = CONGESTION_COLORS[level] ?? fallbackColor;
    if (level === 'severe') counts.severe++;
    else if (level === 'heavy') counts.heavy++;
    else if (level === 'moderate') counts.moderate++;
    else counts.low++;

    const prev = segments[segments.length - 1];
    if (prev && prev.color === color) {
      prev.coordinates.push(coords[i + 1]);
    } else {
      segments.push({ coordinates: [coords[i], coords[i + 1]], color });
    }
  }

  let overall: TrafficLevel = 'low';
  if (counts.severe > 1) overall = 'severe';
  else if (counts.heavy > 2) overall = 'heavy';
  else if (counts.moderate > 2) overall = 'moderate';

  return { segments, overall };
}

export type RouteStep = {
  id: string;
  instructionEn: string;
  instructionBn: string;
  streetName: string;
  distanceMeters: number;
  direction: 'straight' | 'left' | 'right' | 'arrive';
};

const DEMO_STREET_STEPS: RouteStep[] = [
  {
    id: 'step-1',
    instructionEn: 'Head east on Sabujpur Farm Rd',
    instructionBn: 'সবুজপুর খামার রোড ধরে পূর্ব দিকে যান',
    streetName: 'Sabujpur Farm Rd',
    distanceMeters: 850,
    direction: 'straight',
  },
  {
    id: 'step-2',
    instructionEn: 'Turn right onto Bogura–Sherpur Hwy',
    instructionBn: 'ডানে বগুড়া–শেরপুর মহাসড়কে মোড় নিন',
    streetName: 'Bogura–Sherpur Hwy',
    distanceMeters: 2400,
    direction: 'right',
  },
  {
    id: 'step-3',
    instructionEn: 'Turn left at Satmatha Mor toward Bazar Rd',
    instructionBn: 'সাতমাথা মোড়ে বামে বাজার রোডের দিকে যান',
    streetName: 'Bazar Rd',
    distanceMeters: 650,
    direction: 'left',
  },
  {
    id: 'step-4',
    instructionEn: 'Arrive at Sabuj Bazar Store on the right',
    instructionBn: 'ডান পাশে সবুজ বাজার দোকানে পৌঁছান',
    streetName: 'Sabuj Bazar',
    distanceMeters: 120,
    direction: 'arrive',
  },
];

function formatStepDistance(meters: number, lang: Language): string {
  if (meters >= 1000) {
    const km = (meters / 1000).toFixed(1);
    return lang === 'bn' ? `${km} কিমি` : `${km} km`;
  }
  const rounded = Math.max(50, Math.round(meters / 10) * 10);
  return lang === 'bn' ? `${rounded} মি.` : `${rounded} m`;
}

function getStepDirection(type?: string, modifier?: string): RouteStep['direction'] {
  if (type === 'arrive') return 'arrive';
  if (modifier && modifier.includes('left')) return 'left';
  if (modifier && modifier.includes('right')) return 'right';
  return 'straight';
}

function formatBnInstruction(
  direction: RouteStep['direction'],
  streetName: string,
  fallbackEn: string
): string {
  const street = streetName ? `${streetName} দিয়ে ` : '';
  if (direction === 'arrive') {
    return streetName ? `${streetName}-এ গন্তব্যে পৌঁছান` : 'গন্তব্যে পৌঁছান';
  }
  if (direction === 'left') {
    return streetName ? `বামে ${streetName}-এ মোড় নিন` : 'বামে মোড় নিন';
  }
  if (direction === 'right') {
    return streetName ? `ডানে ${streetName}-এ মোড় নিন` : 'ডানে মোড় নিন';
  }
  return street ? `${street}সোজা এগিয়ে যান` : fallbackEn;
}

function DirectionIcon({
  direction,
  color,
  size = 18,
}: {
  direction: RouteStep['direction'];
  color: string;
  size?: number;
}) {
  if (direction === 'left') {
    return <CornerUpLeft color={color} size={size} strokeWidth={2.4} />;
  }
  if (direction === 'right') {
    return <CornerUpRight color={color} size={size} strokeWidth={2.4} />;
  }
  if (direction === 'arrive') {
    return <Flag color={color} size={size} strokeWidth={2.4} />;
  }
  return <ArrowUp color={color} size={size} strokeWidth={2.4} />;
}

export type RouteMapCardProps = {
  lang: Language;
  originLabel: string;
  destinationLabel: string;
  badgeLabel?: string;
  distanceLabel?: string;
  accentColor: string;
  softColor: string;
  borderColor: string;
  originCoords?: [number, number];
  destinationCoords?: [number, number];
  riderCoords?: [number, number] | null;
  progress?: number;
  showDirections?: boolean;
  onSpeakDirection?: (text: string) => void;
};

/**
 * Renders an interactive, smoothly animated 3D Mapbox GL JS map on Web when
 * EXPO_PUBLIC_MAPBOX_TOKEN is configured, and an animated 3D-tilted interactive
 * map otherwise. Optionally displays live turn-by-turn street directions.
 */
export function RouteMapCard({
  lang,
  originLabel,
  destinationLabel,
  badgeLabel,
  distanceLabel,
  accentColor,
  softColor,
  borderColor,
  originCoords = [89.3711, 24.8465],
  destinationCoords = [89.398, 24.856],
  riderCoords = null,
  progress = 0.55,
  showDirections = false,
  onSpeakDirection,
}: RouteMapCardProps) {
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [trafficSegments, setTrafficSegments] = useState<TrafficSegment[]>([]);
  const [trafficLevel, setTrafficLevel] = useState<TrafficLevel>('low');
  const [routeSteps, setRouteSteps] = useState<RouteStep[]>(DEMO_STREET_STEPS);
  const [liveStats, setLiveStats] = useState<{ km: number; mins: number } | null>(
    null
  );
  const [webMapFailed, setWebMapFailed] = useState(false);
  const [staticImageFailed, setStaticImageFailed] = useState(false);
  const [is3D, setIs3D] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [stepsExpanded, setStepsExpanded] = useState(true);

  const [animProgress] = useState(() => new Animated.Value(progress));
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [zoomAnim] = useState(() => new Animated.Value(1));

  const [oLon, oLat] = originCoords;
  const [dLon, dLat] = destinationCoords;

  useEffect(() => {
    Animated.timing(animProgress, {
      toValue: Math.max(0.15, Math.min(0.88, progress)),
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, animProgress]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.55,
          duration: 1100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    Animated.spring(zoomAnim, {
      toValue: zoomLevel,
      friction: 7,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [zoomLevel, zoomAnim]);

  useEffect(() => {
    if (!MAPBOX_TOKEN) return;

    let cancelled = false;
    const url =
      `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/` +
      `${oLon},${oLat};${dLon},${dLat}` +
      `?geometries=geojson&overview=full&steps=true&annotations=congestion,duration&access_token=${encodeURIComponent(
        MAPBOX_TOKEN
      )}`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.routes?.[0]) return;
        const route = json.routes[0];
        const coords: [number, number][] = Array.isArray(route.geometry?.coordinates)
          ? route.geometry.coordinates
          : [];
        if (coords.length > 0) {
          setRouteCoords(coords);
        }
        const congestion: string[] | undefined =
          route.legs?.[0]?.annotation?.congestion;
        if (coords.length >= 2 && Array.isArray(congestion) && congestion.length > 0) {
          const built = buildTrafficSegments(coords, congestion, accentColor);
          setTrafficSegments(built.segments);
          setTrafficLevel(built.overall);
        }
        if (typeof route.distance === 'number' && typeof route.duration === 'number') {
          setLiveStats({
            km: Math.max(0.5, Number((route.distance / 1000).toFixed(1))),
            mins: Math.max(1, Math.round(route.duration / 60)),
          });
        }
        const rawSteps = route.legs?.[0]?.steps;
        if (Array.isArray(rawSteps) && rawSteps.length > 0) {
          const parsed: RouteStep[] = rawSteps.map(
            (
              s: {
                name?: string;
                distance?: number;
                maneuver?: {
                  instruction?: string;
                  type?: string;
                  modifier?: string;
                };
              },
              idx: number
            ) => {
              const direction = getStepDirection(
                s.maneuver?.type,
                s.maneuver?.modifier
              );
              const streetName = s.name?.trim() ?? '';
              const instructionEn =
                s.maneuver?.instruction?.trim() ||
                (streetName ? `Continue on ${streetName}` : 'Continue straight');
              return {
                id: `mb-step-${idx}`,
                instructionEn,
                instructionBn: formatBnInstruction(
                  direction,
                  streetName,
                  instructionEn
                ),
                streetName,
                distanceMeters: Number(s.distance ?? 150),
                direction,
              };
            }
          );
          setRouteSteps(parsed);
        }
      })
      .catch(() => {
        // Silently fall back to demo street steps
      });

    return () => {
      cancelled = true;
    };
  }, [oLon, oLat, dLon, dLat, accentColor]);

  const statsText = liveStats
    ? lang === 'bn'
      ? `${liveStats.km} কিমি • ${liveStats.mins} মিনিট`
      : `${liveStats.km} km • ${liveStats.mins} min`
    : distanceLabel;

  const useInteractiveWeb3D =
    Platform.OS === 'web' && Boolean(MAPBOX_TOKEN) && !webMapFailed;

  const accentHex = accentColor.replace('#', '') || '08233F';
  const clampedProgress = Math.max(0.15, Math.min(0.88, progress));
  const truckLon = Number((oLon + (dLon - oLon) * clampedProgress).toFixed(5));
  const truckLat = Number((oLat + (dLat - oLat) * clampedProgress).toFixed(5));

  let nativeStaticUrl: string | null = null;
  if (!useInteractiveWeb3D && MAPBOX_TOKEN && !staticImageFailed) {
    const midLon = ((oLon + dLon) / 2).toFixed(5);
    const midLat = ((oLat + dLat) / 2).toFixed(5);
    const pitch = is3D ? 55 : 0;
    const bearing = is3D ? -20 : 0;
    const markers =
      `pin-s-f+1D4C35(${oLon},${oLat}),` +
      `pin-s-car+${accentHex}(${truckLon},${truckLat}),` +
      `pin-s-s+08233F(${dLon},${dLat})`;
    nativeStaticUrl =
      `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/` +
      `${markers}/${midLon},${midLat},13,${bearing},${pitch}/600x320@2x?access_token=${encodeURIComponent(
        MAPBOX_TOKEN
      )}`;
  }

  const truckLeft = animProgress.interpolate({
    inputRange: [0.15, 0.88],
    outputRange: ['24%', '74%'],
  });
  const truckTop = animProgress.interpolate({
    inputRange: [0.15, 0.88],
    outputRange: ['60%', '26%'],
  });

  const activeStepIdx = Math.min(
    routeSteps.length - 1,
    Math.floor(clampedProgress * routeSteps.length)
  );
  const activeStep = routeSteps[activeStepIdx] ?? routeSteps[0];
  const activeInstruction =
    lang === 'bn' ? activeStep.instructionBn : activeStep.instructionEn;

  const trafficMeta = {
    low: {
      color: '#16A34A',
      label: lang === 'bn' ? 'ট্রাফিক: স্বাভাবিক' : 'Traffic: Clear',
    },
    moderate: {
      color: '#D97706',
      label: lang === 'bn' ? 'ট্রাফিক: মধ্যম' : 'Traffic: Moderate',
    },
    heavy: {
      color: '#EA580C',
      label: lang === 'bn' ? 'ট্রাফিক: বেশি' : 'Traffic: Heavy',
    },
    severe: {
      color: '#DC2626',
      label: lang === 'bn' ? 'ট্রাফিক: জ্যাম' : 'Traffic: Severe',
    },
  }[trafficLevel];

  return (
    <View style={[styles.card, { borderColor }]}>
      <View style={styles.topBar}>
        <View style={[styles.tagPill, { backgroundColor: softColor }]}>
          <Navigation color={accentColor} size={12} strokeWidth={2.4} />
          <Text style={[styles.tagText, { color: accentColor }]} numberOfLines={1}>
            {badgeLabel || (MAPBOX_TOKEN ? 'Mapbox 3D Traffic' : '3D Demo Map')}
          </Text>
        </View>
        <View style={styles.topRightRow}>
          <View style={styles.trafficPill}>
            <View
              style={[styles.trafficDot, { backgroundColor: trafficMeta.color }]}
            />
            <Text style={styles.trafficText}>{trafficMeta.label}</Text>
          </View>
          {statsText ? (
            <Text style={[styles.statsText, { color: accentColor }]}>{statsText}</Text>
          ) : null}
        </View>
      </View>

      {useInteractiveWeb3D ? (
        <WebMapbox3D
          token={MAPBOX_TOKEN}
          originCoords={originCoords}
          destinationCoords={destinationCoords}
          originLabel={originLabel}
          destinationLabel={destinationLabel}
          routeCoordinates={routeCoords}
          trafficSegments={trafficSegments}
          riderCoords={riderCoords}
          progress={progress}
          accentColor={accentColor}
          onFallback={() => setWebMapFailed(true)}
        />
      ) : (
        <View style={styles.mapImageWrap}>
          <Animated.View
            style={[
              styles.tiltStage,
              {
                transform: [
                  { perspective: 760 },
                  { rotateX: is3D ? '24deg' : '0deg' },
                  { scale: zoomAnim },
                ],
              },
            ]}
          >
            {nativeStaticUrl ? (
              <Image
                source={{ uri: nativeStaticUrl }}
                style={styles.mapImage}
                resizeMode="cover"
                onError={() => setStaticImageFailed(true)}
              />
            ) : (
              <View style={styles.demoMapCanvas}>
                <View style={styles.parkBlockA} />
                <View style={styles.parkBlockB} />
                <View style={styles.riverStrip} />

                <View style={[styles.roadH, { top: '28%' }]} />
                <View style={[styles.roadH, { top: '62%' }]} />
                <View style={[styles.roadV, { left: '26%' }]} />
                <View style={[styles.roadV, { left: '66%' }]} />

                <View style={[styles.routeTrack, { backgroundColor: accentColor }]} />

                <View style={[styles.mapMarker, styles.originMarker]}>
                  <MapPin color="#FFFFFF" size={14} strokeWidth={2.5} />
                </View>

                <Animated.View
                  style={[
                    styles.truckWrap,
                    { left: truckLeft, top: truckTop },
                  ]}
                >
                  <Animated.View
                    style={[
                      styles.truckPulse,
                      {
                        backgroundColor: accentColor,
                        transform: [{ scale: pulseAnim }],
                      },
                    ]}
                  />
                  <View
                    style={[styles.truckMarker, { backgroundColor: accentColor }]}
                  >
                    <Truck color="#FFFFFF" size={15} strokeWidth={2.4} />
                  </View>
                </Animated.View>

                <View
                  style={[
                    styles.mapMarker,
                    styles.destMarker,
                    { backgroundColor: accentColor },
                  ]}
                >
                  <MapPin color="#FFFFFF" size={14} strokeWidth={2.5} />
                </View>
              </View>
            )}
          </Animated.View>

          <View style={styles.demoBadge}>
            <Text style={styles.demoBadgeText}>
              {MAPBOX_TOKEN
                ? 'Mapbox 3D'
                : lang === 'bn'
                  ? '৩ডি ডেমো ম্যাপ • বগুড়া'
                  : '3D Demo Map • Bogura'}
            </Text>
          </View>

          <View style={styles.controlsCol}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.ctrlBtn,
                is3D && { backgroundColor: accentColor, borderColor: accentColor },
              ]}
              onPress={() => setIs3D((prev) => !prev)}
            >
              <Text style={[styles.ctrl3dText, is3D && { color: '#FFFFFF' }]}>
                {is3D ? '3D' : '2D'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.ctrlBtn}
              onPress={() => setZoomLevel((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
            >
              <Plus color="#0F172A" size={14} strokeWidth={2.5} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.ctrlBtn}
              onPress={() => setZoomLevel((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
            >
              <Minus color="#0F172A" size={14} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          <View style={styles.endpointsBar}>
            <View style={styles.endpointChip}>
              <MapPin color="#1D4C35" size={13} strokeWidth={2.4} />
              <Text style={styles.endpointText} numberOfLines={1}>
                {originLabel}
              </Text>
            </View>
            <View style={[styles.endpointChip, { backgroundColor: accentColor }]}>
              <MapPin color="#FFFFFF" size={13} strokeWidth={2.4} />
              <Text style={[styles.endpointText, { color: '#FFFFFF' }]} numberOfLines={1}>
                {destinationLabel}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Turn-by-Turn Street Directions for Active Delivery */}
      {showDirections && activeStep ? (
        <View style={styles.directionsWrap}>
          <View style={[styles.nextTurnBanner, { backgroundColor: accentColor }]}>
            <View style={styles.turnIconBox}>
              <DirectionIcon
                direction={activeStep.direction}
                color={accentColor}
                size={20}
              />
            </View>
            <View style={styles.turnBody}>
              <Text style={styles.turnKicker}>
                {lang === 'bn' ? 'পরবর্তী দিকনির্দেশনা' : 'Next turn'} •{' '}
                {formatStepDistance(activeStep.distanceMeters, lang)}
              </Text>
              <Text style={styles.turnInstruction}>{activeInstruction}</Text>
            </View>
            {onSpeakDirection ? (
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.speakDirBtn}
                onPress={() => onSpeakDirection(activeInstruction)}
              >
                <Volume2 color="#FFFFFF" size={16} strokeWidth={2.3} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.stepsToggleRow}
            onPress={() => setStepsExpanded((prev) => !prev)}
          >
            <Text style={[styles.stepsToggleText, { color: accentColor }]}>
              {lang === 'bn'
                ? `রাস্তার ধাপসমূহ (${routeSteps.length})`
                : `Street directions (${routeSteps.length} steps)`}
            </Text>
            {stepsExpanded ? (
              <ChevronUp color={accentColor} size={16} strokeWidth={2.3} />
            ) : (
              <ChevronDown color={accentColor} size={16} strokeWidth={2.3} />
            )}
          </TouchableOpacity>

          {stepsExpanded ? (
            <View style={styles.stepsList}>
              {routeSteps.map((step, idx) => {
                const isCurrent = idx === activeStepIdx;
                const isPast = idx < activeStepIdx;
                return (
                  <View
                    key={step.id}
                    style={[
                      styles.stepItem,
                      isCurrent && {
                        backgroundColor: softColor,
                        borderColor,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.stepIconSmall,
                        isCurrent && { backgroundColor: accentColor },
                      ]}
                    >
                      <DirectionIcon
                        direction={step.direction}
                        color={isCurrent ? '#FFFFFF' : accentColor}
                        size={14}
                      />
                    </View>
                    <Text
                      style={[
                        styles.stepText,
                        isCurrent && styles.stepTextActive,
                        isPast && styles.stepTextPast,
                      ]}
                      numberOfLines={2}
                    >
                      {lang === 'bn' ? step.instructionBn : step.instructionEn}
                    </Text>
                    <Text style={styles.stepDist}>
                      {formatStepDistance(step.distanceMeters, lang)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    gap: 12,
    ...buyerCardShadow,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    flexShrink: 1,
  },
  tagText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  statsText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trafficPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  trafficDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  trafficText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  mapImageWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E9EFF3',
    height: 210,
  },
  tiltStage: {
    width: '100%',
    height: '100%',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  demoMapCanvas: {
    width: '100%',
    height: '100%',
    backgroundColor: '#EBF0F4',
    position: 'relative',
    overflow: 'hidden',
  },
  parkBlockA: {
    position: 'absolute',
    left: -12,
    bottom: -10,
    width: 130,
    height: 94,
    borderRadius: 26,
    backgroundColor: '#D8EAD6',
  },
  parkBlockB: {
    position: 'absolute',
    right: 18,
    top: 12,
    width: 92,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#DCECD9',
  },
  riverStrip: {
    position: 'absolute',
    left: '38%',
    top: -20,
    width: 24,
    height: 260,
    backgroundColor: '#CFE5F5',
    transform: [{ rotate: '18deg' }],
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
  routeTrack: {
    position: 'absolute',
    left: '14%',
    top: '48%',
    width: '72%',
    height: 4,
    borderRadius: 2,
    opacity: 0.78,
    transform: [{ rotate: '-20deg' }],
  },
  mapMarker: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  originMarker: {
    left: '14%',
    top: '62%',
    backgroundColor: '#1D4C35',
  },
  destMarker: {
    right: '13%',
    top: '18%',
  },
  truckWrap: {
    position: 'absolute',
    width: 36,
    height: 36,
    marginLeft: -18,
    marginTop: -18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  truckPulse: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    opacity: 0.3,
  },
  truckMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  demoBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  demoBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  controlsCol: {
    position: 'absolute',
    top: 8,
    right: 8,
    gap: 5,
    zIndex: 10,
  },
  ctrlBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrl3dText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F172A',
  },
  endpointsBar: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  endpointChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: '48%',
  },
  endpointText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  directionsWrap: {
    gap: 8,
  },
  nextTurnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    padding: 12,
  },
  turnIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  turnBody: {
    flex: 1,
    gap: 2,
  },
  turnKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.82)',
  },
  turnInstruction: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 18,
  },
  speakDirBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  stepsToggleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepsList: {
    gap: 6,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: '#F8FAFC',
  },
  stepIconSmall: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  stepTextActive: {
    fontWeight: '800',
    color: '#0F172A',
  },
  stepTextPast: {
    color: '#94A3B8',
  },
  stepDist: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
});
