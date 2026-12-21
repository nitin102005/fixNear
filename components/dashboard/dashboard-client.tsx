"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import { ArrowUpRight, ChevronDown, LoaderCircle, LocateFixed, MapPin, Plus, X } from "lucide-react";
import { AppSidebar, MobileBottomNav } from "@/components/app/app-nav";
import { Brand } from "@/components/app/brand";
import { NotificationsProvider } from "@/components/notifications/notifications-provider";
import { HeaderNotificationsButton } from "@/components/notifications/notifications-ui";
import { CityPicker } from "@/components/dashboard/city-picker";
import { LocationGate, type GatePhase } from "@/components/dashboard/location-gate";
import { PostCard } from "@/components/dashboard/post-card";
import { citiesForState, locationFor, STATES, type CityLocation } from "@/lib/data/locations";
import {
  locationFromCity,
  locationFromGps,
  readStoredLocation,
  saveStoredLocation,
  type StoredLocation,
} from "@/lib/data/location-storage";
import { distanceKm, type CivicPost } from "@/lib/data/posts";
import type { Account } from "@/lib/auth/session";

/* ------------------------------------------------------------------ */
/* Design tokens                                                      */
/* ------------------------------------------------------------------ */

const displayFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fn-display",
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fn-body",
});

const INK = "#0C0C0D";
const EMERALD = "#059669";
const EASE = [0.16, 1, 0.3, 1] as const;

/** Fine film grain, same matte texture as the landing page. */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

type DashboardPhase = GatePhase | "granted";
type Filter = "Nearby" | "Roads" | "Garbage" | "Water" | "Streetlights" | "Verified" | "Resolved";

const FILTERS: Filter[] = ["Nearby", "Roads", "Garbage", "Water", "Streetlights", "Verified", "Resolved"];

function accountInitials(account: Account) {
  const source = account.fullName || account.email || "FN";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */

/** Word-by-word masked reveal (same motion language as the landing page). */
function WordReveal({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={`block ${className}`} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.1em] align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.07 }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </span>
  );
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const controls = animate(0, to, {
      duration: 1.2,
      ease: EASE,
      onUpdate: (v) => setN(Math.round(v)),
    });
    return () => controls.stop();
  }, [to]);
  return <>{n}</>;
}

function StatTile({
  label,
  value,
  accent = false,
  delay = 0,
}: {
  label: string;
  value: number;
  accent?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE, delay }}
      className="rounded-3xl border border-black/[0.07] bg-white/70 px-4 py-3.5 backdrop-blur-sm"
    >
      <p
        className="fn-display text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums"
        style={{ color: accent ? EMERALD : INK }}
      >
        <CountUp to={value} />
      </p>
      <p className="mt-1.5 text-[11px] font-medium text-zinc-500">{label}</p>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */

export function DashboardClient({
  account,
  posts,
  feedError,
  initialMessage,
  profileWarning,
}: {
  account: Account;
  posts: CivicPost[];
  feedError?: string | null;
  initialMessage?: string;
  profileWarning?: string | null;
}) {
  const [phase, setPhase] = useState<DashboardPhase>("checking");
  const [location, setLocation] = useState<StoredLocation | null>(null);
  const [geoError, setGeoError] = useState("");
  const [filter, setFilter] = useState<Filter>("Nearby");
  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(() => new Set());
  const [showCityModal, setShowCityModal] = useState(false);
  const [locatingPrecise, setLocatingPrecise] = useState(false);
  const [preciseError, setPreciseError] = useState("");
  const [scrolled, setScrolled] = useState(false);

  const reduceMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const progressX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 8));

  /* ---------------------------- location logic (unchanged) ---------------------------- */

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
        const stored = locationFromGps(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
        );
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
          setGeoError("We could not detect your location in time. Try again or choose your city manually.");
        } else {
          setGeoError("We could not detect your location. Try again or choose your city manually.");
        }
        setPhase("denied");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60 * 1000 },
    );
  }, []);

  const locatePrecise = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setPreciseError("Your browser does not support location access.");
      return;
    }

    setPreciseError("");
    setLocatingPrecise(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const stored = locationFromGps(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
        );
        saveStoredLocation(stored);
        setLocation(stored);
        setGeoError("");
        setLocatingPrecise(false);
        setShowCityModal(false);
      },
      (error) => {
        setLocatingPrecise(false);
        setPreciseError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is blocked. Choose a city below or allow location in your browser settings."
            : "Could not get your exact location. Try again or choose a city below.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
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

  useEffect(() => {
    if (!showCityModal) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setShowCityModal(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showCityModal]);

  const handleManualLocation = useCallback((next: CityLocation) => {
    const stored = locationFromCity(next);
    saveStoredLocation(stored);
    setLocation(stored);
    setPhase("granted");
    setGeoError("");
    setPreciseError("");
    setShowCityModal(false);
  }, []);

  /* ---------------------------- feed data ---------------------------- */

  const enrichedPosts = useMemo(
    () =>
      posts
        .filter((post) => !hiddenPostIds.has(post.id))
        .map((post) => {
          const km =
            location && Number.isFinite(post.location.lat) && Number.isFinite(post.location.lng)
              ? distanceKm(location.lat, location.lng, post.location.lat, post.location.lng)
              : undefined;
          return { ...post, location: { ...post.location, distanceKm: km } };
        }),
    [location, posts, hiddenPostIds],
  );

  const handlePostDeleted = useCallback((id: string) => {
    setHiddenPostIds((previous) => {
      const next = new Set(previous);
      next.add(id);
      return next;
    });
  }, []);

  const counts = useMemo(() => {
    const c = {} as Record<Filter, number>;
    for (const f of FILTERS) {
      if (f === "Nearby") c[f] = enrichedPosts.length;
      else if (f === "Verified") c[f] = enrichedPosts.filter((p) => p.verified || p.status === "verified").length;
      else if (f === "Resolved") c[f] = enrichedPosts.filter((p) => p.status === "resolved").length;
      else c[f] = enrichedPosts.filter((p) => p.category === f).length;
    }
    return c;
  }, [enrichedPosts]);

  const filteredPosts = useMemo(() => {
    let list = enrichedPosts;
    if (filter === "Verified") {
      list = list.filter((post) => post.verified || post.status === "verified");
    } else if (filter === "Resolved") {
      list = list.filter((post) => post.status === "resolved");
    } else if (filter !== "Nearby") {
      list = list.filter((post) => post.category === filter);
    }
    if (filter === "Nearby") {
      list = [...list].sort(
        (a, b) =>
          (a.location.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.location.distanceKm ?? Number.POSITIVE_INFINITY),
      );
    }
    return list;
  }, [filter, enrichedPosts]);

  /* ---------------------------- gates ---------------------------- */

  if (phase !== "granted") {
    return (
      <LocationGate phase={phase} error={geoError} onAllow={requestGps} onManual={handleManualLocation} />
    );
  }

  if (!location) {
    return (
      <LocationGate phase="checking" error={geoError} onAllow={requestGps} onManual={handleManualLocation} />
    );
  }

  const cityOptions = citiesForState(location.state);
  const avatarInitials = accountInitials(account);
  const firstName = (account.fullName || "").split(/\s+/)[0] || "";

  const selectClass =
    "h-10 w-full appearance-none rounded-full border border-black/[0.08] bg-white/80 pl-4 pr-9 text-xs font-semibold text-zinc-800 outline-none transition focus:border-[#0C0C0D] focus:ring-4 focus:ring-black/5";

  return (
    <NotificationsProvider>
      <div
        className={`${displayFont.variable} ${bodyFont.variable} relative min-h-dvh bg-[#F4F3F0] text-[#0C0C0D] antialiased selection:bg-[#0C0C0D] selection:text-white`}
        style={{ fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" }}
      >
        <style>{`
          .fn-display { font-family: var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif; }
          @keyframes fn-ping { 0% { transform: scale(1); opacity: .55; } 80%,100% { transform: scale(2.6); opacity: 0; } }
          .fn-ping { animation: fn-ping 2s cubic-bezier(0,0,.2,1) infinite; }
          @media (prefers-reduced-motion: reduce) { .fn-ping { animation: none; } }
        `}</style>

        {/* matte atmosphere: soft light, no neon blobs */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              "radial-gradient(60rem 28rem at 50% -8%, #FFFFFF 0%, rgba(255,255,255,0) 70%), radial-gradient(34rem 22rem at 100% 40%, rgba(5,150,105,0.06) 0%, rgba(5,150,105,0) 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.07]"
          style={{ backgroundImage: GRAIN }}
        />

        {/* ============================ HEADER ============================ */}
        <header className="sticky top-0 z-30">
          <div
            className={`border-b transition-all duration-500 ${
              scrolled
                ? "border-black/[0.07] bg-[#F4F3F0]/80 backdrop-blur-xl"
                : "border-transparent bg-transparent"
            }`}
          >
            <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <Brand href="/dashboard" size="sm" />
                <motion.button
                  type="button"
                  onClick={() => setShowCityModal(true)}
                  aria-label={`Change location, currently ${location.city}`}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  className="hidden h-9 items-center gap-2 rounded-full border border-black/[0.08] bg-white/80 pl-3 pr-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-black/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/5 sm:inline-flex"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="fn-ping absolute inset-0 rounded-full bg-[#059669]" />
                    <span className="relative h-2 w-2 rounded-full bg-[#059669]" />
                  </span>
                  {location.city}
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                </motion.button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCityModal(true)}
                  aria-label={`Change location, currently ${location.city}`}
                  className="inline-flex h-9 max-w-[9.5rem] items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3 text-xs font-semibold text-zinc-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/5 sm:hidden"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                  <span className="truncate">{location.city}</span>
                </button>

                <HeaderNotificationsButton />

                <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
                  <Link
                    href="/dashboard/profile"
                    aria-label="Open profile"
                    className="fn-display inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0C0C0D] text-xs font-semibold tracking-wide text-white ring-2 ring-[#F4F3F0] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
                  >
                    {avatarInitials || "U"}
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>

          {/* scroll progress hairline */}
          {!reduceMotion && (
            <motion.div
              aria-hidden
              style={{ scaleX: progressX }}
              className="absolute inset-x-0 bottom-0 h-px origin-left bg-[#0C0C0D]"
            />
          )}
        </header>

        {/* ============================ BODY ============================ */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 md:pb-12">
          <AppSidebar role={account.role} />

          <main className="mx-auto min-w-0 max-w-2xl flex-1">
            <AnimatePresence>
              {initialMessage ? (
                <motion.p
                  key="init"
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: EASE }}
                  className="mb-4 rounded-2xl border border-emerald-900/10 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                >
                  {initialMessage.slice(0, 180)}
                </motion.p>
              ) : null}
              {profileWarning ? (
                <motion.p
                  key="warn"
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.05 }}
                  className="mb-4 rounded-2xl border border-amber-900/10 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
                >
                  {profileWarning}
                </motion.p>
              ) : null}
            </AnimatePresence>

            {/* ---------- hero ---------- */}
            <section>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE }}
                className="text-xs font-semibold text-zinc-500"
              >
                {greeting()}
                {firstName ? `, ${firstName}` : ""}
              </motion.p>

              <h1 className="fn-display mt-2 text-[2.6rem] font-semibold leading-[0.98] tracking-[-0.04em] sm:text-6xl">
                <WordReveal text="Issues" delay={0.05} />
                <WordReveal text={`near ${location.city}`} className="text-zinc-400" delay={0.2} />
              </h1>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.45 }}
                className="mt-5 flex flex-wrap items-center justify-between gap-3"
              >
                <p className="max-w-sm text-sm leading-6 text-zinc-600">
                  See what neighbours are reporting and help verify fixes together.
                </p>
                <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                  <Link
                    href="/report"
                    className="group inline-flex h-11 items-center gap-2 rounded-full bg-[#0C0C0D] pl-4 pr-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:rotate-90">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                    Report an issue
                  </Link>
                </motion.div>
              </motion.div>

              {/* ---------- stats ---------- */}
              <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-3">
                <StatTile label="Reports nearby" value={counts.Nearby} delay={0.55} />
                <StatTile label="Community verified" value={counts.Verified} accent delay={0.65} />
                <StatTile label="Resolved" value={counts.Resolved} delay={0.75} />
              </div>
            </section>

            {/* ---------- controls ---------- */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.85 }}
              className="sticky top-16 z-20 -mx-4 mt-7 bg-gradient-to-b from-[#F4F3F0] via-[#F4F3F0]/95 to-[#F4F3F0]/0 px-4 pb-4 pt-3 sm:-mx-0 sm:px-0"
            >
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <label className="sr-only" htmlFor="feed-state">
                    State
                  </label>
                  <select
                    id="feed-state"
                    value={location.state}
                    onChange={(event) => {
                      const nextState = event.target.value;
                      const nextCity = citiesForState(nextState)[0];
                      if (nextCity) handleManualLocation(locationFor(nextState, nextCity));
                    }}
                    className={selectClass}
                  >
                    {STATES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                </div>

                <div className="relative">
                  <label className="sr-only" htmlFor="feed-city">
                    City
                  </label>
                  <select
                    id="feed-city"
                    value={location.city}
                    onChange={(event) => handleManualLocation(locationFor(location.state, event.target.value))}
                    className={selectClass}
                  >
                    {cityOptions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                </div>
              </div>

              <div
                className="no-scrollbar -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 py-1"
                role="tablist"
                aria-label="Feed filters"
              >
                {FILTERS.map((item) => {
                  const active = filter === item;
                  const accent = item === "Verified" || item === "Resolved";
                  return (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(item)}
                      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/5 ${
                        active
                          ? "border-transparent text-white"
                          : "border-black/[0.08] bg-white/70 text-zinc-600 hover:border-black/20 hover:text-[#0C0C0D]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="fn-filter-pill"
                          aria-hidden
                          className="absolute inset-0 rounded-full"
                          style={{ background: accent ? EMERALD : INK }}
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="relative">{item}</span>
                      <span
                        className={`fn-display relative text-[10px] tabular-nums ${
                          active ? "text-white/60" : "text-zinc-400"
                        }`}
                      >
                        {counts[item]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.section>

            <AnimatePresence>
              {feedError ? (
                <motion.p
                  key="feed-error"
                  role="alert"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-2 rounded-2xl border border-amber-900/10 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
                >
                  {feedError}
                </motion.p>
              ) : null}
            </AnimatePresence>

            {/* ---------- feed ---------- */}
            <div key={filter} className="mt-2 flex flex-col gap-4">
              {filteredPosts.length ? (
                filteredPosts.map((post, i) => (
                  <motion.div
                    key={post.id}
                    initial={{ opacity: 0, y: 36 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "0px 0px -8% 0px" }}
                    transition={{ duration: 0.9, ease: EASE, delay: Math.min(i, 4) * 0.06 }}
                    whileHover={reduceMotion ? undefined : { y: -4 }}
                  >
                    <PostCard post={post} onDeleted={handlePostDeleted} />
                  </motion.div>
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, ease: EASE }}
                  className="rounded-[2rem] border border-black/[0.07] bg-white/70 px-6 py-14 text-center backdrop-blur-sm"
                >
                  <motion.span
                    animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                    className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8E7E3] text-zinc-600"
                  >
                    <MapPin className="h-6 w-6" />
                  </motion.span>
                  <h2 className="fn-display mt-5 text-xl font-semibold tracking-[-0.03em]">
                    {enrichedPosts.length ? "No reports match these filters" : "No reports yet"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-600">
                    {enrichedPosts.length
                      ? "Try another category or check back soon. New civic issues appear as neighbours report them."
                      : "Be the first to report a civic issue in your neighbourhood."}
                  </p>
                  <div className="mt-6">
                    {enrichedPosts.length ? (
                      <button
                        type="button"
                        onClick={() => setFilter("Nearby")}
                        className="inline-flex h-11 items-center justify-center rounded-full bg-[#0C0C0D] px-6 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                      >
                        Reset filters
                      </button>
                    ) : (
                      <Link
                        href="/report"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0C0C0D] px-6 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                      >
                        Report an issue <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </main>
        </div>

        <MobileBottomNav />

        {/* ============================ LOCATION MODAL ============================ */}
        <AnimatePresence>
          {showCityModal ? (
            <motion.div
              key="city-modal"
              className="fixed inset-0 z-50 flex items-end justify-center bg-[#0C0C0D]/55 px-4 pb-4 backdrop-blur-sm sm:items-center sm:pb-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setShowCityModal(false)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="city-modal-title"
                onClick={(event) => event.stopPropagation()}
                initial={{ y: 48, scale: 0.97, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                exit={{ y: 32, scale: 0.98, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className={`${displayFont.variable} ${bodyFont.variable} relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[2rem] bg-[#F4F3F0] p-6 sm:p-7`}
                style={{ fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" }}
              >
                <button
                  type="button"
                  aria-label="Close location picker"
                  onClick={() => setShowCityModal(false)}
                  className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E8E7E3] text-zinc-600 transition-all hover:rotate-90 hover:bg-[#CFCDC7] hover:text-[#0C0C0D]"
                >
                  <X className="h-4 w-4" />
                </button>

                <p className="text-xs font-semibold text-zinc-500">Location</p>
                <h2
                  id="city-modal-title"
                  className="fn-display mt-1.5 pr-10 text-3xl font-semibold tracking-[-0.035em]"
                >
                  Change location
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-600">
                  Use your exact GPS position for precise distances, or pick a state and city manually.
                </p>

                <div className="mb-5 mt-5 flex flex-col gap-2.5">
                  <motion.button
                    type="button"
                    onClick={locatePrecise}
                    disabled={locatingPrecise}
                    whileHover={locatingPrecise ? undefined : { scale: 1.02 }}
                    whileTap={locatingPrecise ? undefined : { scale: 0.98 }}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0C0C0D] px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {locatingPrecise ? (
                      <>
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                        Detecting precise location…
                      </>
                    ) : (
                      <>
                        <LocateFixed className="h-4 w-4" />
                        Use my exact location
                      </>
                    )}
                  </motion.button>

                  <p className="text-center text-xs leading-5 text-zinc-500">
                    {location.source === "gps"
                      ? `Currently using GPS${
                          location.accuracy ? ` · accurate to about ${location.accuracy} m` : ""
                        } (${location.lat.toFixed(5)}, ${location.lng.toFixed(5)})`
                      : "Currently using a manually chosen city centre."}
                  </p>

                  <AnimatePresence>
                    {preciseError ? (
                      <motion.p
                        role="alert"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden text-xs font-medium leading-5 text-[#DC2626]"
                      >
                        {preciseError}
                      </motion.p>
                    ) : null}
                  </AnimatePresence>
                </div>

                <div className="border-t border-black/10 pt-5">
                  <CityPicker
                    initial={location}
                    onConfirm={handleManualLocation}
                    onCancel={() => setShowCityModal(false)}
                    confirmLabel="Update location"
                  />
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </NotificationsProvider>
  );
}