// Frames the pins of a freshly loaded map while it is still covered, so the
// camera is never seen jumping from the default point to the barbers.

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { YandexMapViewRef } from 'expo-yandex-mapkit';

/** Time given to the tiles of the new camera position before the map shows. */
export const MAP_SETTLE_MS = 350;

interface Params {
  mapRef: RefObject<YandexMapViewRef | null>;
  mapLoaded: boolean;
  /** True while the pins are still being fetched. */
  pending: boolean;
  points: Array<{ latitude: number; longitude: number }>;
  /** Space covered by the header and the bottom sheet. */
  edgePadding: { top: number; right: number; bottom: number; left: number };
}

/** Returns true once the map is ready to be uncovered. */
export function useMapFraming({
  mapRef,
  mapLoaded,
  pending,
  points,
  edgePadding,
}: Params): boolean {
  const didFitRef = useRef(false);
  const [framed, setFramed] = useState(false);
  const { top, right, bottom, left } = edgePadding;

  // Runs once. A single pin keeps the default zoom, so it needs no framing.
  useEffect(() => {
    if (!mapLoaded || didFitRef.current || points.length < 2) return;
    didFitRef.current = true;
    void mapRef.current?.fitMarkers(points, {
      durationSeconds: 0,
      edgePadding: { top, right, bottom, left },
    });
  }, [mapRef, mapLoaded, points, top, right, bottom, left]);

  useEffect(() => {
    if (!mapLoaded || pending) return;
    const timer = setTimeout(() => setFramed(true), MAP_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [mapLoaded, pending]);

  return framed;
}
