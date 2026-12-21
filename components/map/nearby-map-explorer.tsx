"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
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
const EASE = [0.16, 1, 0.3, 1] as const;

/** Works even where the font variable is not provided by a parent. */
const DISPLAY = { fontFamily: "var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" };

function formatDistance(km: number | undefined) {
  if (typeof km !== "number" || !Number.isFinite(km)) return "Distance unknown";
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

/** Number that rolls when it changes. */
function RollingNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex h-[1.1em] overflow-hidden tabular-nums leading-none">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function NearbyMapExplorer({
  posts,
  error,
}: {
  posts: CivicPost[];
  error: string | null;
}) {
  const reduceMotion = useReducedMotion();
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
            ? distanceKm(userLocation.lat, userLocation.lng, post.location.lat, post.location.lng)
            : undefined;
        return { post, km };
      })
      .sort((a, b) => (a.km ?? Number.POSITIVE_INFINITY) - (b.km ?? Number.POSITIVE_INFINITY));
  }, [posts, userLocation]);

  const pinned = useMemo(() => items.filter(({ post }) => hasCoordinates(post.location)), [items]);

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
    <div className="flex flex-col gap-7">
      <AnimatePresence>
        {error ? (
          <motion.div
            key="map-error"
            role="alert"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="flex items-start gap-2.5 rounded-2xl border border-amber-900/10 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{error}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Map card. `isolate` keeps Leaflet's high z-indexes from escaping above the navbar. */}
      <motion.section
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: EASE }}
        className="flex flex-col gap-3"
      >
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-black/[0.08] bg-[#E8E7E3] p-1.5">
          <div className="relative overflow-hidden rounded-[1.5rem]">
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
              className="h-[22rem] sm:h-[30rem]"
              ariaLabel="Map of nearby civic reports"
            />

            {/* Top-right: locate button (top-left is reserved for Leaflet's zoom controls) */}
            <motion.button
              type="button"
              onClick={handleLocate}
              disabled={locating}
              aria-label="Use my current location"
              whileHover={locating ? undefined : { scale: 1.05 }}
              whileTap={locating ? undefined : { scale: 0.95 }}
              className="absolute right-3 top-3 z-[800] inline-flex h-10 items-center gap-2 rounded-full bg-[#0C0C0D] px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/25 disabled:opacity-80"
            >
              {locating ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Locating…
                </>
              ) : (
                <>
                  <LocateFixed className="h-4 w-4" />
                  My location
                </>
              )}
            </motion.button>

            {/* Bottom-left: report counter (clear of zoom controls and attribution) */}
            <span className="pointer-events-none absolute bottom-3 left-3 z-[800] inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#0C0C0D] backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                {!reduceMotion && (
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-[#059669]"
                    animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
                <span className="relative h-2 w-2 rounded-full bg-[#059669]" />
              </span>
              <RollingNumber value={pinned.length} />
              pinned {pinned.length === 1 ? "report" : "reports"}
            </span>

            <AnimatePresence>
              {!pinned.length ? (
                <motion.div
                  key="empty-map"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 z-[750] flex items-center justify-center bg-[#0C0C0D]/20 px-6"
                >
                  <motion.div
                    initial={{ y: 24, scale: 0.96, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 240, damping: 24, delay: 0.15 }}
                    className="pointer-events-auto max-w-xs rounded-[1.75rem] bg-[#F4F3F0] px-6 py-6 text-center"
                  >
                    <motion.span
                      animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                      className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8E7E3] text-zinc-600"
                    >
                      <MapPin className="h-5 w-5" />
                    </motion.span>
                    <p
                      className="mt-4 text-lg font-semibold tracking-[-0.03em] text-[#0C0C0D]"
                      style={DISPLAY}
                    >
                      No reports pinned yet
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-zinc-600">
                      Civic issues reported around you will appear here with their exact location.
                    </p>
                    <Link
                      href="/report"
                      className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0C0C0D] px-5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Report an issue
                    </Link>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {locationError ? (
            <motion.p
              key="loc-error"
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 px-2 text-xs font-medium text-[#DC2626]"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {locationError}
            </motion.p>
          ) : (
            <motion.p
              key={statusLine}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="flex items-center gap-2 px-2 text-xs leading-5 text-zinc-500"
            >
              <Info className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              {statusLine}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.section>

      {/* Nearby list */}
      <section className="flex flex-col gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: EASE }}
          className="flex items-end justify-between gap-3 px-1"
        >
          <div>
            <p className="text-xs font-semibold text-zinc-500">Closest first</p>
            <h2
              className="mt-1 text-2xl font-semibold leading-none tracking-[-0.04em] text-[#0C0C0D] sm:text-3xl"
              style={DISPLAY}
            >
              Reported around you
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-black/[0.08] bg-white/70 px-3 py-1.5 text-[11px] font-semibold text-zinc-600">
            <span style={DISPLAY} className="tabular-nums text-[#0C0C0D]">
              {posts.length}
            </span>{" "}
            total
          </span>
        </motion.div>

        {items.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.slice(0, 8).map(({ post, km }, index) => (
              <motion.li
                key={post.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "0px 0px -6% 0px" }}
                transition={{ duration: 0.8, ease: EASE, delay: (index % 2) * 0.07 }}
                whileHover={reduceMotion ? undefined : { y: -4 }}
              >
                <Link
                  href={`/post/${post.id}`}
                  className="group flex h-full items-center gap-4 rounded-[1.75rem] border border-black/[0.07] bg-white/85 px-4 py-4 transition-colors duration-500 hover:border-black/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10"
                >
                  <span
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8E7E3] text-sm font-semibold tabular-nums text-zinc-500 transition-colors duration-500 group-hover:bg-[#0C0C0D] group-hover:text-white"
                    style={DISPLAY}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#0C0C0D]"
                        style={DISPLAY}
                      >
                        {post.title}
                      </p>
                      {post.urgent ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-[#DC2626]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
                          Urgent
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {post.location.name}
                      {post.location.city ? ` · ${post.location.city}` : ""}
                    </p>
                    {typeof km === "number" ? (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                        <MapPin className="h-3 w-3" />
                        {formatDistance(km)}
                      </p>
                    ) : null}
                  </div>

                  <span
                    aria-hidden
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-[#F4F3F0] text-[#0C0C0D] transition-all duration-500 group-hover:-rotate-45 group-hover:border-transparent group-hover:bg-[#0C0C0D] group-hover:text-white"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </motion.li>
            ))}
          </ul>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="rounded-[1.75rem] border border-dashed border-black/15 bg-white/50 px-4 py-12 text-center"
          >
            <p className="text-base font-semibold tracking-[-0.02em] text-[#0C0C0D]" style={DISPLAY}>
              Nothing reported yet
            </p>
            <p className="mt-1.5 text-xs text-zinc-500">
              Reports from your community will appear here as soon as they are posted.
            </p>
          </motion.div>
        )}
      </section>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: EASE }}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        className="w-full sm:w-fit"
      >
        <Link
          href="/report"
          className="group inline-flex h-14 w-full items-center justify-center gap-3 rounded-full bg-[#0C0C0D] pl-5 pr-7 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20 sm:w-fit"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:rotate-90">
            <Plus className="h-4 w-4" />
          </span>
          Report an issue here
        </Link>
      </motion.div>
    </div>
  );
}