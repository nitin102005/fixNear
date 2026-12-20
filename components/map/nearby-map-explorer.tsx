"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Info,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Plus,
} from "lucide-react";
import { CivicMap } from "@/components/map/civic-map";
import type { MapPoint } from "@/components/map/map-canvas";
import { distanceKm, type CivicPost } from "@/lib/data/posts";
import {
  hasCoordinates,
  locationFromGps,
  readStoredLocation,
  saveStoredLocation,
  type StoredLocation,
} from "@/lib/data/location-storage";

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];

function formatDistance(km: number | undefined) {
  if (typeof km !== "number" || !Number.isFinite(km)) return "Distance unknown";
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

export function NearbyMapExplorer({
  posts,
  error,
}: {
  posts: CivicPost[];
  error: string | null;
}) {
  const [userLocation, setUserLocation] = useState<StoredLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setUserLocation(readStoredLocation());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const items = useMemo(() => {
    return posts
      .map((post) => {
        const km =
          userLocation && hasCoordinates(post.location)
            ? distanceKm(
                userLocation.lat,
                userLocation.lng,
                post.location.lat,
                post.location.lng,
              )
            : undefined;
        return { post, km };
      })
      .sort((a, b) => (a.km ?? Number.POSITIVE_INFINITY) - (b.km ?? Number.POSITIVE_INFINITY));
  }, [posts, userLocation]);

  const pinned = useMemo(
    () => items.filter(({ post }) => hasCoordinates(post.location)),
    [items],
  );

  const points = useMemo<MapPoint[]>(
    () =>
      pinned.map(({ post, km }) => ({
        id: post.id,
        lat: post.location.lat,
        lng: post.location.lng,
        title: post.title,
        subtitle:
          typeof km === "number"
            ? [post.location.name, formatDistance(km)].filter(Boolean).join(" · ")
            : post.location.name,
        status: post.status,
        urgent: post.urgent,
        href: `/post/${post.id}`,
      })),
    [pinned],
  );

  const center = useMemo<[number, number]>(() => {
    if (userLocation) return [userLocation.lat, userLocation.lng];
    if (pinned.length) return [pinned[0].post.location.lat, pinned[0].post.location.lng];
    return DEFAULT_CENTER;
  }, [pinned, userLocation]);

  function handleLocate() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationError("Your browser does not support location access.");
      return;
    }

    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = locationFromGps(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
        );
        saveStoredLocation(next);
        setUserLocation(next);
        setLocating(false);
      },
      (positionError) => {
        setLocating(false);
        setLocationError(
          positionError.code === positionError.PERMISSION_DENIED
            ? "Location permission was blocked. Showing your saved area instead."
            : "We could not refresh your location. Showing your saved area instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60 * 1000 },
    );
  }

  const statusLine = userLocation
    ? userLocation.source === "gps"
      ? `Centred on your GPS location${userLocation.accuracy ? ` (±${userLocation.accuracy} m)` : ""}.`
      : `Centred on ${userLocation.city}. Allow location for exact nearby distances.`
    : "Allow location access for exact distances, or tap a pin to view the report.";

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm leading-6 text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Map card. `isolate` keeps Leaflet's high z-indexes from escaping above the navbar. */}
      <section className="flex flex-col gap-3">
        <div className="relative isolate overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/5">
          <CivicMap
            points={points}
            center={center}
            zoom={userLocation ? 13 : 12}
            userLocation={
              userLocation && userLocation.source !== "manual"
                ? {
                    lat: userLocation.lat,
                    lng: userLocation.lng,
                    accuracy: userLocation.accuracy,
                  }
                : null
            }
            fitPoints={!userLocation}
            className="h-[22rem] sm:h-[28rem]"
            ariaLabel="Map of nearby civic reports"
          />

          {/* Top-right: locate button (top-left is reserved for Leaflet's zoom controls) */}
          <button
            type="button"
            onClick={handleLocate}
            disabled={locating}
            aria-label="Use my current location"
            className="absolute right-3 top-3 z-[800] inline-flex h-10 items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 px-4 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/10 backdrop-blur-md transition hover:bg-white hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 active:scale-95 disabled:opacity-70"
          >
            {locating ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin text-[#059669]" />
                Locating…
              </>
            ) : (
              <>
                <LocateFixed className="h-4 w-4 text-[#059669]" />
                My location
              </>
            )}
          </button>

          {/* Bottom-left: report counter (clear of zoom controls and attribution) */}
          <span className="pointer-events-none absolute bottom-3 left-3 z-[800] inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/10 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#059669]" />
            </span>
            {pinned.length} pinned {pinned.length === 1 ? "report" : "reports"}
          </span>

          {!pinned.length ? (
            <div className="pointer-events-none absolute inset-0 z-[750] flex items-center justify-center px-6">
              <div className="pointer-events-auto max-w-xs rounded-2xl border border-slate-200/80 bg-white/95 px-6 py-5 text-center shadow-xl shadow-slate-900/10 backdrop-blur-md">
                <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-[#059669]">
                  <MapPin className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-900">No reports pinned yet</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Civic issues reported around you will appear here with their exact location.
                </p>
                <Link
                  href="/report"
                  className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#1E293B] px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Report an issue
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {locationError ? (
          <p
            role="alert"
            className="flex items-center gap-2 px-1 text-xs font-medium text-[#DC2626]"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {locationError}
          </p>
        ) : (
          <p className="flex items-center gap-2 px-1 text-xs leading-5 text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {statusLine}
          </p>
        )}
      </section>

      {/* Nearby list */}
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between px-1">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Reported around you
            </h2>
            <p className="text-xs text-slate-500">Closest issues appear first</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            {posts.length} total
          </span>
        </div>

        {items.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.slice(0, 8).map(({ post, km }, index) => (
              <li key={post.id}>
                <Link
                  href={`/post/${post.id}`}
                  className="group flex h-full items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm shadow-slate-900/5 transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-xs font-bold text-slate-500 transition-colors group-hover:bg-emerald-50 group-hover:text-[#059669]">
                    {index + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {post.title}
                      </p>
                      {post.urgent ? (
                        <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#DC2626]">
                          Urgent
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {post.location.name}
                      {post.location.city ? ` · ${post.location.city}` : ""}
                    </p>
                    {typeof km === "number" ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                        <MapPin className="h-3 w-3" />
                        {formatDistance(km)}
                      </p>
                    ) : null}
                  </div>

                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-[#059669]" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">Nothing reported yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Reports from your community will appear here as soon as they are posted.
            </p>
          </div>
        )}
      </section>

      <Link
        href="/report"
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E293B] px-6 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-700 active:scale-[0.98] sm:w-fit"
      >
        <Plus className="h-4 w-4" />
        Report an issue here
      </Link>
    </div>
  );
}