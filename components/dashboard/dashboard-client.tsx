"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, ChevronDown, MapPin, X } from "lucide-react";
import { AppSidebar, MobileBottomNav } from "@/components/app/app-nav";
import { Brand } from "@/components/app/brand";
import { CityPicker } from "@/components/dashboard/city-picker";
import { LocationGate, type GatePhase } from "@/components/dashboard/location-gate";
import { PostCard } from "@/components/dashboard/post-card";
import { citiesForState, locationFor, nearestCity, STATES, type CityLocation } from "@/lib/data/locations";
import { POSTS } from "@/lib/data/posts";
import type { Account } from "@/lib/auth/session";

const STORAGE_KEY = "fixnear.location.v1";

type StoredLocation = CityLocation & { source: "gps" | "manual" };
type DashboardPhase = GatePhase | "granted";
type Filter = "Nearby" | "Roads" | "Garbage" | "Water" | "Streetlights" | "Verified" | "Resolved";

const FILTERS: Filter[] = [
  "Nearby",
  "Roads",
  "Garbage",
  "Water",
  "Streetlights",
  "Verified",
  "Resolved",
];

const NOTIFICATIONS = [
  {
    title: "Your report was verified",
    detail: "3 neighbours confirmed the pothole near 100 Ft Road.",
    time: "12m ago",
    tone: "bg-[#059669]",
  },
  {
    title: "Status changed to In Progress",
    detail: "BBMP crew assigned for the garbage overflow report.",
    time: "1h ago",
    tone: "bg-[#1E293B]",
  },
  {
    title: "New comment on a nearby issue",
    detail: "Priya asked if the water leak is still active.",
    time: "3h ago",
    tone: "bg-[#DC2626]",
  },
];

function accountInitials(account: Account) {
  const source = account.fullName || account.email || "FN";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function readStoredLocation(): StoredLocation | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocation>;
    if (
      typeof parsed.state !== "string" ||
      typeof parsed.city !== "string" ||
      typeof parsed.lat !== "number" ||
      typeof parsed.lng !== "number"
    ) {
      return null;
    }
    return {
      state: parsed.state,
      city: parsed.city,
      lat: parsed.lat,
      lng: parsed.lng,
      source: parsed.source === "gps" ? "gps" : "manual",
    };
  } catch {
    return null;
  }
}

function saveStoredLocation(location: StoredLocation) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Private browsing or storage disabled: keep the in-memory location only.
  }
}

export function DashboardClient({
  account,
  initialMessage,
  profileWarning,
}: {
  account: Account;
  initialMessage?: string;
  profileWarning?: string | null;
}) {
  const [phase, setPhase] = useState<DashboardPhase>("checking");
  const [location, setLocation] = useState<StoredLocation | null>(null);
  const [geoError, setGeoError] = useState("");
  const [filter, setFilter] = useState<Filter>("Nearby");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [showCityModal, setShowCityModal] = useState(false);

  const requestGps = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Your browser does not support location access. Choose your city manually.");
      setPhase("denied");
      return;
    }

    setGeoError("");
    setPhase("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const match = nearestCity(position.coords.latitude, position.coords.longitude);
        const stored: StoredLocation = { ...match, source: "gps" };
        saveStoredLocation(stored);
        setLocation(stored);
        setPhase("granted");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(
            "Location permission was blocked. Allow it in your browser settings or choose your city manually.",
          );
        } else if (error.code === error.TIMEOUT) {
          setGeoError(
            "We could not detect your location in time. Try again or choose your city manually.",
          );
        } else {
          setGeoError(
            "We could not detect your location. Try again or choose your city manually.",
          );
        }
        setPhase("denied");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      // Wait one microtask so initial paint is not blocked by browser checks.
      await Promise.resolve();
      if (cancelled) return;

      const saved = readStoredLocation();
      if (saved) {
        setLocation(saved);
        setPhase("granted");
        return;
      }

      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        setGeoError("Your browser does not support location access. Choose your city manually.");
        setPhase("denied");
        return;
      }

      if (navigator.permissions?.query) {
        try {
          const result = await navigator.permissions.query({
            name: "geolocation" as PermissionName,
          });
          if (cancelled) return;
          if (result.state === "granted") {
            requestGps();
          } else if (result.state === "denied") {
            setGeoError(
              "Location permission was blocked. Allow it in your browser settings or choose your city manually.",
            );
            setPhase("denied");
          } else {
            setPhase("prompt");
          }
        } catch {
          if (!cancelled) setPhase("prompt");
        }
      } else {
        setPhase("prompt");
      }
    }

    void boot();

    return () => {
      cancelled = true;
    };
  }, [requestGps]);

  const handleManualLocation = useCallback((next: CityLocation) => {
    const stored: StoredLocation = { ...next, source: "manual" };
    saveStoredLocation(stored);
    setLocation(stored);
    setPhase("granted");
    setGeoError("");
    setShowCityModal(false);
  }, []);

  const filteredPosts = useMemo(() => {
    let list = [...POSTS];
    if (filter === "Verified") {
      list = list.filter((post) => post.verified);
    } else if (filter === "Resolved") {
      list = list.filter((post) => post.status === "resolved");
    } else if (filter !== "Nearby") {
      list = list.filter((post) => post.category === filter);
    }
    if (filter === "Nearby") {
      list.sort((a, b) => a.location.distanceKm - b.location.distanceKm);
    }
    return list;
  }, [filter]);

  if (phase !== "granted") {
    return (
      <LocationGate
        phase={phase}
        error={geoError}
        onAllow={requestGps}
        onManual={handleManualLocation}
      />
    );
  }

  if (!location) {
    return (
      <LocationGate
        phase="checking"
        error={geoError}
        onAllow={requestGps}
        onManual={handleManualLocation}
      />
    );
  }

  const cityOptions = citiesForState(location.state);
  const avatarInitials = accountInitials(account);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed -left-32 top-20 h-80 w-80 rounded-full bg-emerald-500/8 blur-3xl" />
      <div className="pointer-events-none fixed -right-24 top-1/3 h-80 w-80 rounded-full bg-slate-500/8 blur-3xl" />

      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Brand href="/dashboard" size="sm" />
            <button
              type="button"
              onClick={() => setShowCityModal(true)}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-white sm:inline-flex"
            >
              <MapPin className="h-3.5 w-3.5 text-[#059669]" />
              {location.city}
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCityModal(true)}
              className="inline-flex h-9 max-w-[9.5rem] items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 text-xs font-medium text-slate-600 sm:hidden"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
              <span className="truncate">{location.city}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white" />
              </button>

              {notificationsOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setNotificationsOpen(false)}
                    className="fixed inset-0 z-10 cursor-default"
                  />
                  <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-xl shadow-slate-900/10 backdrop-blur-md">
                    <div className="flex items-center justify-between px-2 py-1.5">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                        Notifications
                      </p>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#059669]">
                        3 new
                      </span>
                    </div>
                    <div className="flex flex-col">
                      {NOTIFICATIONS.map((item) => (
                        <div
                          key={item.title}
                          className="flex gap-2.5 rounded-xl px-2 py-2.5 hover:bg-slate-50"
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.tone}`} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800">{item.title}</p>
                            <p className="mt-0.5 text-xs leading-5 text-slate-500">
                              {item.detail}
                            </p>
                            <p className="mt-1 text-[10px] text-slate-400">{item.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <Link
              href="/dashboard/profile"
              aria-label="Open profile"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1E293B] text-xs font-semibold text-white ring-2 ring-white transition-opacity hover:opacity-90"
            >
              {avatarInitials || "U"}
            </Link>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 md:pb-10">
        <AppSidebar role={account.role} />

        <main className="mx-auto min-w-0 flex-1 max-w-2xl">
          {initialMessage ? (
            <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
              {initialMessage.slice(0, 180)}
            </p>
          ) : null}
          {profileWarning ? (
            <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm leading-6 text-amber-950">
              {profileWarning}
            </p>
          ) : null}

          <div className="flex flex-col gap-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Community feed
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Issues near you
            </h1>
            <p className="text-sm leading-6 text-slate-600">
              See what neighbours are reporting in{" "}
              <span className="font-medium text-slate-800">{location.city}</span> and help verify
              fixes together.
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="feed-state">
                State
              </label>
              <select
                id="feed-state"
                value={location.state}
                onChange={(event) => {
                  const nextState = event.target.value;
                  const nextCity = citiesForState(nextState)[0];
                  if (nextCity) {
                    handleManualLocation(locationFor(nextState, nextCity));
                  }
                }}
                className="h-10 rounded-full border border-slate-200 bg-white/80 px-3.5 text-xs font-medium text-slate-700 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
              >
                {STATES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="feed-city">
                City
              </label>
              <select
                id="feed-city"
                value={location.city}
                onChange={(event) => {
                  const nextCity = event.target.value;
                  handleManualLocation(locationFor(location.state, nextCity));
                }}
                className="h-10 rounded-full border border-slate-200 bg-white/80 px-3.5 text-xs font-medium text-slate-700 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
              >
                {cityOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div
              className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
              role="tablist"
              aria-label="Feed filters"
            >
              {FILTERS.map((item) => {
                const active = filter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(item)}
                    className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-xs font-semibold transition-colors ${
                      active
                        ? item === "Verified" || item === "Resolved"
                          ? "border-[#059669] bg-[#059669] text-white"
                          : "border-[#1E293B] bg-[#1E293B] text-white"
                        : "border-slate-200 bg-white/75 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-slate-900"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-4">
            {filteredPosts.length ? (
              filteredPosts.map((post) => <PostCard key={post.id} post={post} />)
            ) : (
              <div className="rounded-3xl border border-slate-200/80 bg-white/75 px-6 py-12 text-center backdrop-blur-md">
                <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                  <MapPin className="h-6 w-6" />
                </span>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  No reports match these filters
                </h2>
                <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-600">
                  Try another category or check back soon — new civic issues appear as neighbours
                  report them.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter("Nearby")}
                  className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      <MobileBottomNav />

      {showCityModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur-md">
            <button
              type="button"
              aria-label="Close location picker"
              onClick={() => setShowCityModal(false)}
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="pr-8 text-lg font-semibold tracking-tight text-slate-900">
              Change location
            </h2>
            <p className="mb-4 mt-1 text-sm leading-6 text-slate-600">
              Pick your state and city to personalise your nearby feed.
            </p>
            <CityPicker
              initial={location}
              onConfirm={handleManualLocation}
              onCancel={() => setShowCityModal(false)}
              confirmLabel="Update location"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
