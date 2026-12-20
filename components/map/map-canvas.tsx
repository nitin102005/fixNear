"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { PostStatus } from "@/lib/data/posts";

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  status?: PostStatus;
  urgent?: boolean;
  href?: string;
};

export type PickedLocation = {
  lat: number;
  lng: number;
};

export type MapCanvasProps = {
  points?: MapPoint[];
  center: [number, number];
  zoom?: number;
  /** Viewer marker. Shown with an accuracy ring when accuracy is available. */
  userLocation?: (PickedLocation & { accuracy?: number }) | null;
  /** Current pin position for picker mode. Renders a draggable marker. */
  pickedPoint?: PickedLocation | null;
  /** Enables tap-to-pick and pin dragging. */
  onPick?: (location: PickedLocation) => void;
  /** Fit the viewport to all points (otherwise the map keeps center/zoom). */
  fitPoints?: boolean;
  className?: string;
  ariaLabel?: string;
};

const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

const PIN_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function pointVariant(point: MapPoint) {
  if (point.status === "resolved") return "resolved";
  if (point.urgent || point.status === "rejected") return "urgent";
  if (point.status === "verified" || point.status === "in_progress") return "verified";
  return "default";
}

function pointIcon(point: MapPoint) {
  return L.divIcon({
    className: "fixnear-marker",
    html: `<span class="fixnear-pin fixnear-pin--${pointVariant(point)}">${PIN_SVG}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32],
  });
}

const pickedIcon = L.divIcon({
  className: "fixnear-marker",
  html: `<span class="fixnear-pin fixnear-pin--picked"><span class="fixnear-pin-halo" aria-hidden="true"></span>${PIN_SVG}</span>`,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -38],
});

const userIcon = L.divIcon({
  className: "fixnear-marker",
  html: '<span class="fixnear-user-dot"><span class="fixnear-user-pulse" aria-hidden="true"></span></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -10],
});

function pointPopup(point: MapPoint) {
  const subtitle = point.subtitle
    ? `<p class="fixnear-popup-meta">${escapeHtml(point.subtitle)}</p>`
    : "";
  const link = point.href
    ? `<a class="fixnear-popup-link" href="${escapeHtml(point.href)}">Open report</a>`
    : "";
  return `<div class="fixnear-popup">
    <p class="fixnear-popup-title">${escapeHtml(point.title)}</p>
    ${subtitle}
    ${link}
  </div>`;
}

export function MapCanvas({
  points = [],
  center,
  zoom = 13,
  userLocation = null,
  pickedPoint = null,
  onPick,
  fitPoints = false,
  className = "h-64 w-full",
  ariaLabel = "Map",
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const userRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const fittedRef = useRef(false);
  // Remember points placed by tapping/dragging so the viewport does not jump
  // to recenter on the pin the user just positioned.
  const lastPickedRef = useRef<PickedLocation | null>(null);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const [centerLat, centerLng] = center;
  const pointsKey = points
    .map((point) => `${point.id}:${point.lat}:${point.lng}:${point.status ?? ""}:${point.urgent ? 1 : 0}:${point.title}:${point.subtitle ?? ""}:${point.href ?? ""}`)
    .join("|");
  const pointsRef = useRef(points);
  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  // Mount the Leaflet map once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [centerLat, centerLng],
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
      keyboard: true,
    });

    L.tileLayer(TILE_URL, {
      attribution: ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    map.on("click", (event: L.LeafletMouseEvent) => {
      const picked = { lat: event.latlng.lat, lng: event.latlng.lng };
      lastPickedRef.current = picked;
      onPickRef.current?.(picked);
    });

    mapRef.current = map;

    // The map chunk loads after hydration; make sure tiles fill the container.
    const invalidate = () => map.invalidateSize();
    const frame = window.requestAnimationFrame(invalidate);
    const timer = window.setTimeout(invalidate, 250);
    window.addEventListener("resize", invalidate);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("resize", invalidate);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      userRef.current = null;
      pickMarkerRef.current = null;
      fittedRef.current = false;
      lastPickedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow the requested center when it changes (but not for user-placed pins).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (fitPoints && pointsRef.current.length) return;
    const lastPicked = lastPickedRef.current;
    if (
      lastPicked &&
      Math.abs(lastPicked.lat - centerLat) < 1e-9 &&
      Math.abs(lastPicked.lng - centerLng) < 1e-9
    ) {
      lastPickedRef.current = null;
      return;
    }
    map.setView([centerLat, centerLng], map.getZoom(), { animate: false });
  }, [centerLat, centerLng, fitPoints]);

  // Render report pins.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current?.remove();
    const layer = L.layerGroup().addTo(map);
    markersRef.current = layer;

    for (const point of pointsRef.current) {
      const marker = L.marker([point.lat, point.lng], {
        icon: pointIcon(point),
        title: point.title,
      });
      marker.bindPopup(pointPopup(point), {
        closeButton: true,
        minWidth: 180,
        maxWidth: 260,
        autoPanPadding: [24, 24],
      });
      marker.addTo(layer);
    }

    if (fitPoints && !fittedRef.current && pointsRef.current.length) {
      fittedRef.current = true;
      if (pointsRef.current.length === 1) {
        const only = pointsRef.current[0];
        map.setView([only.lat, only.lng], Math.max(zoom, 14));
      } else {
        map.fitBounds(
          L.latLngBounds(pointsRef.current.map((point) => [point.lat, point.lng] as [number, number])),
          { padding: [44, 44], maxZoom: 15 },
        );
      }
    }
  }, [pointsKey, fitPoints, zoom]);

  // Render the viewer marker and optional accuracy ring.
  const userLat = userLocation?.lat;
  const userLng = userLocation?.lng;
  const userAccuracy = userLocation?.accuracy;

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    userRef.current?.remove();
    userRef.current = null;
    if (typeof userLat !== "number" || typeof userLng !== "number") return;

    const layer = L.layerGroup().addTo(map);
    userRef.current = layer;

    if (typeof userAccuracy === "number" && userAccuracy > 0) {
      L.circle([userLat, userLng], {
        radius: Math.min(Math.max(userAccuracy, 8), 2500),
        color: "#059669",
        weight: 1,
        opacity: 0.55,
        fillColor: "#059669",
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(layer);
    }

    L.marker([userLat, userLng], {
      icon: userIcon,
      interactive: false,
      keyboard: false,
      zIndexOffset: 500,
    }).addTo(layer);
  }, [userLat, userLng, userAccuracy]);

  // Render the draggable picker pin.
  const pickedLat = pickedPoint?.lat;
  const pickedLng = pickedPoint?.lng;

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (typeof pickedLat !== "number" || typeof pickedLng !== "number") {
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      return;
    }

    if (!pickMarkerRef.current) {
      const marker = L.marker([pickedLat, pickedLng], {
        icon: pickedIcon,
        draggable: true,
        autoPan: true,
        zIndexOffset: 700,
        title: "Drag to adjust the exact location",
      }).addTo(map);

      marker.on("dragend", () => {
        const position = marker.getLatLng();
        const picked = { lat: position.lat, lng: position.lng };
        lastPickedRef.current = picked;
        onPickRef.current?.(picked);
      });

      if (onPickRef.current) {
        marker.bindTooltip("Drag pin to adjust", {
          direction: "top",
          offset: [0, -36],
          opacity: 0.95,
          className: "fixnear-tooltip",
        });
      }

      pickMarkerRef.current = marker;
    } else {
      pickMarkerRef.current.setLatLng([pickedLat, pickedLng]);
    }
  }, [pickedLat, pickedLng]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="application"
      aria-label={ariaLabel}
    />
  );
}
