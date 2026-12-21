"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { formatCoordinates } from "@/lib/data/location-storage";
import type { PickedLocation } from "@/components/map/map-canvas";

const MapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((module) => module.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-100/80 text-xs font-medium text-slate-500">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3.5 py-2">
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          Loading map…
        </span>
      </div>
    ),
  },
);

export type PickedCoordinates = PickedLocation & { accuracy?: number };

export function LocationPickerMap({
  value,
  onChange,
  readOnly = false,
  accuracy,
  onRefresh,
  refreshing = false,
  className = "h-56 sm:h-64",
  ariaLabel = "Pick the exact report location",
}: {
  value: PickedLocation;
  onChange?: (location: PickedCoordinates) => void;
  readOnly?: boolean;
  accuracy?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const interactive = !readOnly && Boolean(onChange);

  const pickedPoint = useMemo(
    () => ({ lat: value.lat, lng: value.lng }),
    [value.lat, value.lng],
  );

  function locate() {
    if (!onChange) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setError("Your browser does not support precise location. Tap the map to place the pin.");
      return;
    }

    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onChange({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (positionError) => {
        setLocating(false);
        setError(
          positionError.code === positionError.PERMISSION_DENIED
            ? "Location permission was blocked. Tap the map or drag the pin instead."
            : "We could not get your precise location. Tap the map or drag the pin instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`relative z-0 isolate overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shadow-sm shadow-slate-900/5 ${className}`}
      >
        <MapCanvas
          className="h-full w-full"
          center={[value.lat, value.lng]}
          zoom={readOnly ? 17 : 16}
          userLocation={
            readOnly ? { lat: value.lat, lng: value.lng, accuracy } : null
          }
          pickedPoint={interactive ? pickedPoint : null}
          onPick={interactive ? onChange : undefined}
          ariaLabel={ariaLabel}
        />

        {readOnly ? (
          onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="absolute right-3 top-3 z-[800] inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/10 backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-70"
            >
              {refreshing ? (
                <>
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#059669]" />
                  Refining…
                </>
              ) : (
                <>
                  <LocateFixed className="h-3.5 w-3.5 text-[#059669]" />
                  Refresh location
                </>
              )}
            </button>
          ) : null
        ) : (
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="absolute right-3 top-3 z-[800] inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/10 backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-70"
          >
            {locating ? (
              <>
                <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#059669]" />
                Locating…
              </>
            ) : (
              <>
                <LocateFixed className="h-3.5 w-3.5 text-[#059669]" />
                Use my location
              </>
            )}
          </button>
        )}

        <span className="pointer-events-none absolute bottom-3 left-3 z-[800] inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/92 px-2.5 py-1 text-[10px] font-medium text-slate-600 shadow-sm backdrop-blur-md">
          <MapPin className="h-3 w-3 text-[#059669]" />
          {readOnly
            ? typeof accuracy === "number" && Number.isFinite(accuracy)
              ? `GPS ±${Math.round(accuracy)} m`
              : "Current GPS position"
            : formatCoordinates(value.lat, value.lng)}
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      ) : (
        <p className="text-xs leading-5 text-slate-500">
          {readOnly
            ? "Locked to the live GPS position captured by this device. The report pin cannot be moved."
            : "Tap the map or drag the pin to the exact spot. GPS pins are stored with full precision."}
        </p>
      )}
    </div>
  );
}
