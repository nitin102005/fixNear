"use client";



import Link from "next/link";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type Lenis from "lenis";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";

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

/* ------------------------------------------------------------------ */
/* Content                                                            */
/* ------------------------------------------------------------------ */

/** Matte palette: flat, slightly warm neutrals. */
const INK = "#0C0C0D";
const GRAPHITE = "#1C1C1E";
const BONE = "#E8E7E3";
const PAPER = "#F4F3F0";
const STONE = "#CFCDC7";

/** One entry per stacked panel, in order. */
const PANELS = [
  { id: "hero", label: "Start", bg: INK, dark: true },
  { id: "community", label: "Community", bg: BONE, dark: false },
  { id: "how", label: "How it works", bg: PAPER, dark: false },
  { id: "features", label: "Features", bg: GRAPHITE, dark: true },
  { id: "stats", label: "Numbers", bg: STONE, dark: false },
  { id: "voices", label: "Voices", bg: PAPER, dark: false },
  { id: "join", label: "Join", bg: INK, dark: true },
] as const;
const N = PANELS.length;

const ANCHORS: Record<string, number> = { "#community": 1, "#how": 2, "#features": 3 };

const IMAGES = {

  collections: ["/landing/community.jpg", "/landing/ai-eval.jpg", "/landing/verified.jpg"],
  trust: ["/landing/smart-eval.jpg", "/landing/verification.jpg", "/landing/tracking.jpg"],
  features: ["/landing/pothole-garbage.jpg", "/landing/phone-report.jpg"],
};

const NAV = [
  { label: "How It Works", href: "#how" },
  { label: "Features", href: "#features" },
  { label: "Community", href: "#community" },
  { label: "Get Started", href: "/signup" },
];

const HERO_LINES = ["REPORT LOCAL ISSUES.", "VERIFY TOGETHER.", "TRACK RESOLUTION."];

const HERO_CARDS = [
  { title: "Community Reports", text: "Explore nearby civic issues.", img: IMAGES.collections[0] },
  { title: "AI Evaluation", text: "Smart issue analysis and severity detection.", img: IMAGES.collections[1] },
  { title: "Verified Issues", text: "Community-supported reporting.", img: IMAGES.collections[2] },
];

const SLIDES = [
  { title: "Smart Evaluation", text: "AI-assisted image and description analysis.", img: IMAGES.trust[0] },
  { title: "Community Verification", text: "People collectively support genuine reports.", img: IMAGES.trust[1] },
  { title: "Transparent Tracking", text: "Follow reports through their progress.", img: IMAGES.trust[2] },
];

const ROWS = [
  { n: "01", title: "Report an Issue", text: "Capture a photo, add a description, and mark the exact location." },
  {
    n: "02",
    title: "AI Evaluation",
    text: "AI analyzes the submitted image and description to identify the issue, estimate severity and help detect duplicates.",
  },
  { n: "03", title: "Community Support", text: "Nearby citizens discover reports and upvote issues that need attention." },
  { n: "04", title: "Track Progress", text: "Follow updates as administrators review and manage reported issues." },
];

const FEATURE_CARDS = [
  {
    title: "Location-Based Reporting",
    text: "Report problems with photographs and precise map locations.",
    img: IMAGES.features[0],
    rotate: -3,
  },
  {
    title: "AI-Powered Evaluation",
    text: "Analyze civic issues, identify categories, estimate severity and support smarter prioritization.",
    img: IMAGES.features[1],
    rotate: 3,
  },
];

const STATS = [
  { value: 24, suffix: "/7", label: "Issue Reporting", count: false, display: "24/7" },
  { value: 4, suffix: "+", label: "Issue Categories", count: true, display: "4+" },
  { value: 0, suffix: "", label: "Smart Evaluation", count: false, display: "AI" },
  { value: 1, suffix: "", label: "Shared Community Platform", count: true, display: "1" },
];

const QUOTES = [
  "Reporting a local problem should not be complicated. Having its location and details in one place makes it easier to bring attention to it.",
  "AI-assisted evaluation and community support can help highlight important issues instead of leaving reports scattered.",
  "Being able to follow an issue's status makes the reporting process more transparent.",
];

const FOOTER_COLS = [
  { title: "Platform", links: ["How It Works", "AI Evaluation", "Community", "Features"] },
  { title: "Explore", links: ["Report an Issue", "Discover Issues", "Track Reports"] },
  { title: "Company", links: ["About FixNear", "Contact", "Privacy Policy", "Terms"] },
];

const EASE = [0.16, 1, 0.3, 1] as const;

/** Fine film grain, flat matte texture. Light specks for dark panels, dark specks for light ones. */
const grain = (rgb: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 ${rgb} 0 0 0 0 ${rgb} 0 0 0 0 ${rgb} 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const GRAIN_LIGHT_SPECKS = grain("0");
const GRAIN_DARK_SPECKS = grain("1");

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ */
/* Building blocks                                                    */
/* ------------------------------------------------------------------ */

/** Local 0..1 progress of "the next panel is covering this one". */
const PanelCtx = createContext<MotionValue<number> | null>(null);

/** Image with a flat graphite fallback behind it. */
function Img({
  src,
  alt,
  className = "",
  imgClassName = "",
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`relative overflow-hidden bg-[#27272A] ${className}`}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setOk(false)}
          className={`absolute inset-0 h-full w-full object-cover grayscale-[35%] contrast-[1.05] ${imgClassName}`}
        />
      ) : null}
    </div>
  );
}

/** Word-by-word masked reveal. */
function WordReveal({
  text,
  className = "",
  wordClassName = "",
  delay = 0,
  activeOverride,
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  activeOverride?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-5% 0px" });
  const active = activeOverride !== undefined ? activeOverride : inView;
  return (
    <span ref={ref} className={`block ${className}`} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span
            className={`inline-block ${wordClassName}`}
            initial={{ y: "110%" }}
            animate={active ? { y: 0 } : { y: "110%" }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.07 }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Scroll-triggered fade/slide reveal. */
function Reveal({
  children,
  delay = 0,
  y = 40,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-5% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function CountUp({ to, suffix, display, enabled }: { to: number; suffix: string; display: string; enabled: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled || !inView) return;
    const unsub = mv.on("change", (v) => setN(Math.round(v)));
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / 1600, 1);
      mv.set(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [enabled, inView, mv, to]);
  return <span ref={ref}>{enabled ? `${n}${suffix}` : display}</span>;
}

/** Endless horizontal loop. Two identical rows, each slides by its own width. */
function Marquee({
  children,
  duration = 40,
  reverse = false,
  className = "",
  pauseOnHover = false,
}: {
  children: React.ReactNode;
  duration?: number;
  reverse?: boolean;
  className?: string;
  pauseOnHover?: boolean;
}) {
  const style = { animationDuration: `${duration}s`, animationDirection: reverse ? "reverse" : "normal" } as const;
  const row = "fn-marq flex min-w-full shrink-0 items-center";
  return (
    <div className={`group/marq flex select-none overflow-hidden whitespace-nowrap ${className}`}>
      <div className={`${row} ${pauseOnHover ? "group-hover/marq:[animation-play-state:paused]" : ""}`} style={style}>
        {children}
      </div>
      <div
        aria-hidden
        className={`${row} ${pauseOnHover ? "group-hover/marq:[animation-play-state:paused]" : ""}`}
        style={style}
      >
        {children}
      </div>
    </div>
  );
}

const Dot = () => <span aria-hidden className="mx-6 inline-block h-[0.28em] w-[0.28em] shrink-0 rounded-full bg-current sm:mx-10" />;

/**
 * One stacked card. It pins at the top; once the next card starts covering it,
 * it shrinks, lifts slightly and dims behind a flat matte veil.
 */
function Panel({
  index,
  progress,
  children,
  className = "",
}: {
  index: number;
  progress: MotionValue<number>;
  children: React.ReactNode;
  className?: string;
}) {
  const meta = PANELS[index];
  const last = index === N - 1;
  const local = useTransform(progress, (v) => clamp(v * (N - 1) - index));
  const scale = useTransform(local, [0, 1], [1, 0.92]);
  const y = useTransform(local, [0, 1], ["0%", "-2.5%"]);
  const dim = useTransform(local, [0, 1], [0, 0.6]);

  return (
    <section id={meta.id} className="sticky top-0 h-dvh w-full" style={{ zIndex: index + 1 }}>
      <motion.div
        style={last ? undefined : { scale, y }}
        className={`relative h-full w-full origin-top overflow-hidden ${
          index > 0 ? "rounded-t-[1.75rem] sm:rounded-t-[3rem]" : ""
        } ${className}`}
      >
        <div style={{ background: meta.bg }} className="absolute inset-0" />
        <PanelCtx.Provider value={local}>{children}</PanelCtx.Provider>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 opacity-[0.16]"
          style={{ backgroundImage: meta.dark ? GRAIN_DARK_SPECKS : GRAIN_LIGHT_SPECKS }}
        />
        {!last && (
          <motion.div aria-hidden style={{ opacity: dim }} className="pointer-events-none absolute inset-0 z-30 bg-black" />
        )}
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */

export default function FixNearLanding() {
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  /* Adaptive rem scaling and Lenis-compatible scroll behavior (restored on unmount) */
  useEffect(() => {
    const html = document.documentElement;
    const prevFontSize = html.style.fontSize;
    const prevScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    const apply = () => {
      const w = window.innerWidth;
      html.style.fontSize = w < 768 ? "16px" : `${Math.min(Math.max((w / 1440) * 16, 14), 20)}px`;
    };
    apply();
    window.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      html.style.fontSize = prevFontSize;
      html.style.scrollBehavior = prevScrollBehavior;
    };
  }, []);

  /* Intro loader progress */
  const hasLoadedRef = useRef(false);
  useEffect(() => {
    if (hasLoadedRef.current) return;
    const start = performance.now();
    let raf = 0;
    let doneTimer: ReturnType<typeof setTimeout> | undefined;
    const tick = (t: number) => {
      const p = Math.min((t - start) / 2200, 1);
      setProgress(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        doneTimer = setTimeout(() => {
          hasLoadedRef.current = true;
          setLoaded(true);
        }, 250);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, []);

  /* Lenis smooth scrolling (paused while loading or when overlays are open) */
  const lenisRef = useRef<Lenis | null>(null);
  useEffect(() => {
    let raf = 0;
    let destroyed = false;
    (async () => {
      const { default: LenisCtor } = await import("lenis");
      if (destroyed) return;
      const lenis = new LenisCtor({
        duration: 1.25,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
      lenisRef.current = lenis;
      const loop = (time: number) => {
        lenis.raf(time);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      lenisRef.current?.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lock = !loaded || menuOpen || contactOpen;
    if (lock) lenisRef.current?.stop();
    else lenisRef.current?.start();
    document.body.style.overflow = lock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [loaded, menuOpen, contactOpen]);

  /* Carousel autoplay (loops) */
  const next = useCallback(() => setSlide((s) => (s + 1) % SLIDES.length), []);
  const prev = useCallback(() => setSlide((s) => (s - 1 + SLIDES.length) % SLIDES.length), []);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(next, 5000);
    return () => clearInterval(id);
  }, [paused, next, slide]);

  /* Stack progress: 0 at the first panel, 1 when the last panel is fully pinned */
  const stackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stackRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = Math.min(N - 1, Math.max(0, Math.round(v * (N - 1))));
    setActive((a) => (a === i ? a : i));
  });

  /* Navigation: jump to a panel by index */
  const goToPanel = (i: number, duration = 1.5) => {
    const el = stackRef.current;
    if (!el) return;
    const top = el.offsetTop + (el.offsetHeight / N) * i;
    if (lenisRef.current) lenisRef.current.scrollTo(top, { duration });
    else window.scrollTo({ top, behavior: "smooth" });
  };
  const goTo = (href: string) => {
    setMenuOpen(false);
    const i = ANCHORS[href];
    if (i !== undefined) goToPanel(i);
  };

  const theme = PANELS[active];
  const eyebrow = "text-sm font-semibold";
  const heading = "fn-display font-semibold leading-[1.02] tracking-[-0.035em]";

  return (
    <div
      className={`${displayFont.variable} ${bodyFont.variable} fn-root relative text-[#0C0C0D] antialiased selection:bg-[#0C0C0D] selection:text-white`}
      style={{ background: INK, fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" }}
    >
      <style>{`
        html { scrollbar-width: none; -ms-overflow-style: none; }
        html::-webkit-scrollbar, body::-webkit-scrollbar { display: none; width: 0; height: 0; }
        .fn-display { font-family: var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif; }
        .fn-marq { animation-name: fn-marq; animation-timing-function: linear; animation-iteration-count: infinite; }
        @keyframes fn-marq { from { transform: translateX(0); } to { transform: translateX(-100%); } }
        .fn-outline { -webkit-text-stroke: 1.5px currentColor; color: transparent; }
        @media (prefers-reduced-motion: reduce) {
          .fn-marq { animation: none; }
          * { transition-duration: .01ms !important; }
        }
      `}</style>

      {/* ============================ LOADER ============================ */}
      <AnimatePresence>
        {!loaded && (
          <motion.div
            key="loader"
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden"
            style={{ background: INK }}
            exit={{ y: "-100%" }}
            transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="overflow-hidden">
              <motion.p
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="fn-display text-5xl font-semibold tracking-[-0.04em] text-white sm:text-7xl"
              >
                Fix<span className="font-medium text-zinc-500">Near</span>
              </motion.p>
            </div>
            <div className="mt-10 h-[2px] w-56 overflow-hidden rounded-full bg-white/12 sm:w-72">
              <div className="h-full rounded-full bg-white" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-4 text-xs tabular-nums tracking-[0.28em] text-zinc-400">{progress}%</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================ HEADER ============================ */}
      <header className="fixed inset-x-0 top-0 z-50">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between px-5 py-4 sm:px-8">
          <button
            onClick={() => goToPanel(0, 2)}
            className={`fn-display text-xl font-semibold tracking-[-0.03em] transition-colors duration-500 ${
              theme.dark ? "text-white" : "text-[#0C0C0D]"
            }`}
          >
            Fix<span className={theme.dark ? "text-zinc-500" : "text-zinc-500"}>Near</span>
          </button>

          <nav className="hidden items-center gap-1 rounded-full border border-black/10 bg-[#F4F3F0] p-1.5 md:flex">
            {NAV.slice(0, 3).map((n) => (
              <button
                key={n.label}
                onClick={() => goTo(n.href)}
                className="rounded-full px-4 py-2 text-sm font-medium text-[#52525B] transition-colors hover:bg-[#E8E7E3] hover:text-[#0C0C0D]"
              >
                {n.label}
              </button>
            ))}
            <Link
              href="/signup"
              className="rounded-full bg-[#0C0C0D] px-5 py-2 text-sm font-semibold text-white transition-transform hover:scale-[1.04]"
            >
              Get Started
            </Link>
          </nav>

          <button
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-[#F4F3F0] text-[#0C0C0D] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* ===================== SIDE INDEX (replaces the scrollbar) ===================== */}
      <nav
        aria-label="Sections"
        className={`fixed right-5 top-1/2 z-50 hidden -translate-y-1/2 flex-col items-end gap-3 transition-colors duration-500 md:flex ${
          theme.dark ? "text-white" : "text-[#0C0C0D]"
        }`}
      >
        {PANELS.map((p, i) => (
          <button
            key={p.id}
            aria-label={`Go to ${p.label}`}
            aria-current={i === active}
            onClick={() => goToPanel(i)}
            className="group flex items-center gap-3"
          >
            <span
              className={`fn-display text-xs font-medium tabular-nums transition-all duration-300 ${
                i === active ? "translate-x-0 opacity-100" : "translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-70"
              }`}
            >
              {String(i + 1).padStart(2, "0")} {p.label}
            </span>
            <span
              className="block h-[2px] rounded-full bg-current transition-all duration-500"
              style={{ width: i === active ? 28 : 10, opacity: i === active ? 1 : 0.4 }}
            />
          </button>
        ))}
      </nav>

      {/* ===================== FULLSCREEN NAV OVERLAY ===================== */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="menu"
            className="fixed inset-0 z-[90] flex flex-col px-6 py-5 text-white"
            style={{ background: INK }}
            initial={{ clipPath: "circle(0% at 92% 6%)" }}
            animate={{ clipPath: "circle(150% at 92% 6%)" }}
            exit={{ clipPath: "circle(0% at 92% 6%)" }}
            transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="flex items-center justify-between">
              <span className="fn-display text-xl font-semibold tracking-[-0.03em]">
                Fix<span className="text-zinc-500">Near</span>
              </span>
              <button
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-16 flex flex-1 flex-col gap-3">
              {NAV.map((n, i) => (
                <li key={n.label} className="overflow-hidden">
                  <motion.div
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.8, ease: EASE, delay: 0.25 + i * 0.07 }}
                  >
                    {n.href.startsWith("/") ? (
                      <Link
                        href={n.href}
                        onClick={() => setMenuOpen(false)}
                        className="fn-display block text-5xl font-semibold tracking-[-0.03em] transition-colors hover:text-zinc-500"
                      >
                        {n.label}
                      </Link>
                    ) : (
                      <button
                        onClick={() => goTo(n.href)}
                        className="fn-display block text-5xl font-semibold tracking-[-0.03em] transition-colors hover:text-zinc-500"
                      >
                        {n.label}
                      </button>
                    )}
                  </motion.div>
                </li>
              ))}
            </ul>
            <div className="flex gap-3 pb-4">
              <Link href="/login" className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold hover:bg-white/10">
                Login
              </Link>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setContactOpen(true);
                }}
                className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0C0C0D] hover:bg-zinc-200"
              >
                Contact
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================ CONTACT MODAL ============================ */}
      <AnimatePresence>
        {contactOpen && (
          <motion.div
            key="contact"
            className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setContactOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Get in touch"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, scale: 0.96, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 30, scale: 0.97, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="relative w-full max-w-md rounded-[2rem] bg-[#F4F3F0] p-8"
            >
              <button
                aria-label="Close"
                onClick={() => setContactOpen(false)}
                className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E8E7E3] text-[#52525B] transition-colors hover:bg-[#CFCDC7] hover:text-[#0C0C0D]"
              >
                <X className="h-4 w-4" />
              </button>
              <p className={`${eyebrow} text-[#52525B]`}>Get in touch</p>
              <h3 className="fn-display mt-3 text-3xl font-semibold tracking-[-0.03em]">Let&apos;s fix things together.</h3>
              <p className="mt-3 text-sm leading-6 text-[#52525B]">
                The fastest way to raise a local problem is to report it. Create an account to post an issue, or log in to
                follow your existing reports.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/signup"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#0C0C0D] text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  Create an Account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-black/15 text-sm font-semibold text-[#0C0C0D] transition-colors hover:bg-[#E8E7E3]"
                >
                  Login
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================ THE STACK ============================ */}
      <div ref={stackRef} className="relative">
        {/* 1. HERO */}
        <Panel index={0} progress={scrollYProgress}>
          <HeroBody loaded={loaded} onCommunity={() => goTo("#community")} />
        </Panel>

        {/* 2. COMMUNITY */}
        <Panel index={1} progress={scrollYProgress}>
          {/* looping ghost type */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[-2vh] z-0 text-[#D8D6D0]">
            <Marquee duration={55}>
              <span className="fn-display text-[min(34vw,38dvh)] font-semibold uppercase leading-none tracking-[-0.06em]">
                Community
              </span>
              <Dot />
              <span className="fn-display fn-outline text-[min(34vw,38dvh)] font-semibold uppercase leading-none tracking-[-0.06em]">
                Together
              </span>
              <Dot />
            </Marquee>
          </div>

          <div className="relative z-10 mx-auto grid h-full max-w-[90rem] grid-cols-1 content-center items-center gap-6 px-5 pb-6 pt-20 sm:px-8 lg:grid-cols-2 lg:gap-14">
            <div>
              <Reveal>
                <p className={`${eyebrow} text-[#52525B]`}>Community powered</p>
              </Reveal>
              <h2 className={`${heading} mt-3 text-[min(11vw,6dvh)] sm:text-[min(6vw,10dvh)]`}>
                <WordReveal text="Built Around" />
                <WordReveal text="Real Problems" />
                <WordReveal text="Stronger Together" wordClassName="text-zinc-500" />
              </h2>
              <Reveal delay={0.2}>
                <span className="mt-5 inline-flex rounded-full bg-[#0C0C0D] px-4 py-1.5 text-sm font-semibold text-white">
                  AI + Community
                </span>
                <p className="mt-4 hidden max-w-md text-base leading-7 text-[#52525B] sm:block">
                  Every report matters. AI helps evaluate submitted issues while community participation helps highlight
                  genuine local problems.
                </p>
              </Reveal>

              <Reveal delay={0.3} className="mt-6 flex items-center gap-4">
                <button
                  aria-label="Previous slide"
                  onClick={prev}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-black/15 text-[#0C0C0D] transition-all hover:scale-105 hover:border-[#0C0C0D]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  aria-label="Next slide"
                  onClick={next}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#0C0C0D] text-white transition-all hover:scale-105 hover:bg-zinc-800"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="ml-2 flex gap-2">
                  {SLIDES.map((_, i) => (
                    <button
                      key={i}
                      aria-label={`Go to slide ${i + 1}`}
                      onClick={() => setSlide(i)}
                      className="h-2 rounded-full transition-all duration-500"
                      style={{ width: i === slide ? 32 : 8, background: i === slide ? INK : "#A1A1AA" }}
                    />
                  ))}
                </div>
              </Reveal>
            </div>

            <div
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              className="relative mx-auto h-[36dvh] w-auto max-w-full lg:h-[62dvh]"
              style={{ aspectRatio: "4 / 5" }}
            >
              <div className="relative h-full w-full overflow-hidden rounded-[2rem] bg-[#0C0C0D] sm:rounded-[2.5rem]">
                <AnimatePresence mode="popLayout">
                  <motion.div
                    key={slide}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 1.12, x: 40 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.96, x: -40 }}
                    transition={{ duration: 0.9, ease: EASE }}
                  >
                    <Img src={SLIDES[slide].img} alt={SLIDES[slide].title} className="h-full w-full" />
                    <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[#0C0C0D]/70" />
                    <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                      <p className="text-xs tabular-nums tracking-[0.2em] text-zinc-400">
                        0{slide + 1} / 0{SLIDES.length}
                      </p>
                      <h3 className="fn-display mt-1 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{SLIDES[slide].title}</h3>
                      <p className="mt-1 text-sm leading-6 text-zinc-300">{SLIDES[slide].text}</p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
              <div aria-hidden className="absolute -bottom-4 -right-4 -z-10 h-full w-full rounded-[2rem] bg-[#CFCDC7] sm:rounded-[2.5rem]" />
            </div>
          </div>
        </Panel>

        {/* 3. HOW IT WORKS */}
        <Panel index={2} progress={scrollYProgress}>
          <div className="relative z-10 mx-auto grid h-full max-w-[90rem] grid-cols-1 content-center gap-6 px-5 pb-6 pt-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
            <div className="lg:self-center">
              <Reveal>
                <p className={`${eyebrow} text-[#52525B]`}>How FixNear works</p>
              </Reveal>
              <h2 className={`${heading} mt-3 text-[min(11vw,6dvh)] sm:text-[min(6vw,10dvh)]`}>
                <WordReveal text="Simple to Report" />
                <WordReveal text="Easy to Track" wordClassName="text-zinc-500" />
              </h2>
            </div>

            <div className="border-t border-black/12">
              {ROWS.map((r, i) => (
                <Reveal key={r.n} delay={i * 0.06} y={30}>
                  <motion.div
                    whileHover="hover"
                    initial="rest"
                    className="group relative grid cursor-default grid-cols-[2.5rem_1fr_auto] items-center gap-3 border-b border-black/12 py-[min(2.2dvh,1.1rem)] sm:grid-cols-[4rem_1fr_auto] sm:gap-6"
                  >
                    <motion.div
                      aria-hidden
                      className="absolute inset-0 origin-left bg-[#E8E7E3]"
                      variants={{ rest: { scaleX: 0 }, hover: { scaleX: 1 } }}
                      transition={{ duration: 0.6, ease: EASE }}
                    />
                    <span className="fn-display relative text-sm font-semibold tabular-nums text-zinc-400 transition-colors group-hover:text-[#0C0C0D] sm:text-lg">
                      {r.n}
                    </span>
                    <div className="relative">
                      <motion.h3
                        variants={{ rest: { x: 0 }, hover: { x: 12 } }}
                        transition={{ type: "spring", stiffness: 260, damping: 24 }}
                        className="fn-display text-xl font-semibold tracking-[-0.025em] sm:text-3xl"
                      >
                        {r.title}
                      </motion.h3>
                      <p className="mt-1 max-w-xl text-sm leading-6 text-[#52525B]">{r.text}</p>
                    </div>
                    <motion.span
                      variants={{
                        rest: { rotate: 0, backgroundColor: PAPER, color: INK },
                        hover: { rotate: 45, backgroundColor: INK, color: "#FFFFFF" },
                      }}
                      transition={{ type: "spring", stiffness: 300, damping: 22 }}
                      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-black/15 sm:h-12 sm:w-12"
                    >
                      <ArrowRight className="h-5 w-5 -rotate-45" />
                    </motion.span>
                  </motion.div>
                </Reveal>
              ))}
            </div>
          </div>
        </Panel>

        {/* 4. FEATURES */}
        <Panel index={3} progress={scrollYProgress}>
          <div className="relative z-10 mx-auto grid h-full max-w-[90rem] grid-cols-1 content-center gap-6 px-5 pb-6 pt-20 text-white sm:px-8 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-16">
            <div>
              <Reveal>
                <p className={`${eyebrow} text-zinc-400`}>Explore FixNear</p>
              </Reveal>
              <h2 className={`${heading} mt-3 text-[min(11vw,6dvh)] sm:text-[min(6vw,10dvh)]`}>
                <WordReveal text="Technology" />
                <WordReveal text="With Purpose" />
                <WordReveal text="Built For Communities" wordClassName="text-zinc-500" />
              </h2>
              <Reveal delay={0.15}>
                <p className="mt-5 hidden max-w-md text-base leading-7 text-zinc-400 sm:block">
                  One platform to report civic problems, understand their severity, discover nearby issues and make
                  community concerns more visible.
                </p>
              </Reveal>
            </div>

            <div className="flex items-center justify-center gap-4 sm:gap-8">
              {FEATURE_CARDS.map((f, i) => (
                <Reveal key={f.title} delay={i * 0.12} y={70}>
                  <motion.div
                    initial={{ rotate: f.rotate }}
                    whileHover={{ rotate: 0, y: -10, scale: 1.02 }}
                    transition={{ type: "spring", stiffness: 180, damping: 18 }}
                    className="group relative h-[36dvh] overflow-hidden rounded-[1.75rem] bg-[#0C0C0D] sm:rounded-[2.25rem] lg:h-[62dvh]"
                    style={{ aspectRatio: "4 / 5" }}
                  >
                    <Img
                      src={f.img}
                      alt={f.title}
                      className="h-full w-full transition-transform duration-[1200ms] ease-out group-hover:scale-110"
                    />
                    <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-[#0C0C0D] p-4 sm:inset-x-4 sm:bottom-4 sm:rounded-3xl sm:p-5">
                      <h3 className="fn-display text-sm font-semibold tracking-[-0.02em] sm:text-lg">{f.title}</h3>
                      <p className="mt-1 hidden text-sm leading-6 text-zinc-400 sm:block">{f.text}</p>
                    </div>
                  </motion.div>
                </Reveal>
              ))}
            </div>
          </div>
        </Panel>

        {/* 5. STATS */}
        <Panel index={4} progress={scrollYProgress}>
          <div className="relative z-10 mx-auto flex h-full max-w-[90rem] flex-col justify-center px-5 pb-[14dvh] pt-20 sm:px-8">
            <Reveal>
              <p className={`${eyebrow} text-[#52525B]`}>By the numbers</p>
            </Reveal>
            <h2 className={`${heading} mt-3 text-[min(11vw,6dvh)] sm:text-[min(6vw,10dvh)]`}>
              <WordReveal text="Every Report" />
              <WordReveal text="Creates Awareness" wordClassName="text-[#52525B]" />
            </h2>

            <div className="mt-8 grid grid-cols-2 border-l border-t border-black/15 lg:grid-cols-4">
              {STATS.map((s, i) => (
                <Reveal
                  key={s.label}
                  delay={i * 0.1}
                  y={30}
                  className="border-b border-r border-black/15 p-5 transition-colors hover:bg-black/[0.04] sm:p-8"
                >
                  <p className="fn-display text-[min(14vw,10dvh)] font-semibold leading-none tracking-[-0.04em]">
                    <CountUp to={s.value} suffix={s.suffix} display={s.display} enabled={s.count} />
                  </p>
                  <p className="mt-3 text-sm text-[#3F3F46] sm:text-base">{s.label}</p>
                </Reveal>
              ))}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 z-10 border-t border-black/15 py-4 text-[#0C0C0D]">
            <Marquee duration={30} reverse>
              {["Potholes", "Garbage", "Water leaks", "Streetlights"].map((t) => (
                <span key={t} className="flex items-center">
                  <span className="fn-display text-[min(8vw,6dvh)] font-semibold tracking-[-0.03em]">{t}</span>
                  <Dot />
                </span>
              ))}
            </Marquee>
          </div>
        </Panel>

        {/* 6. TESTIMONIALS */}
        <Panel index={5} progress={scrollYProgress}>
          <div className="relative z-10 flex h-full flex-col justify-center pb-6 pt-20">
            <div className="mx-auto w-full max-w-[90rem] px-5 sm:px-8">
              <Reveal>
                <p className={`${eyebrow} text-[#52525B]`}>Community voices</p>
              </Reveal>
              <h2 className={`${heading} mt-3 text-[min(11vw,6dvh)] sm:text-[min(6vw,10dvh)]`}>
                <WordReveal text="Why Communities" />
                <WordReveal text="Need FixNear" wordClassName="text-zinc-500" />
              </h2>
            </div>

            <Marquee duration={60} pauseOnHover className="mt-8">
              {[...QUOTES, ...QUOTES].map((q, i) => (
                <figure
                  key={i}
                  className="mr-5 flex h-[min(46dvh,22rem)] w-[min(80vw,26rem)] shrink-0 flex-col justify-between whitespace-normal rounded-[2rem] bg-[#E8E7E3] p-7"
                >
                  <div>
                    <span className="fn-display block text-6xl font-semibold leading-none text-zinc-400">“</span>
                    <blockquote className="mt-1 text-base leading-7 text-[#0C0C0D] sm:text-lg sm:leading-8">{q}</blockquote>
                  </div>
                  <figcaption className="text-xs text-[#52525B]">Illustrative statement of intended value</figcaption>
                </figure>
              ))}
            </Marquee>
          </div>
        </Panel>

        {/* 7. FOOTER */}
        <Panel index={6} progress={scrollYProgress}>
          <div className="relative z-10 mx-auto flex h-full max-w-[90rem] flex-col justify-between px-5 pb-5 pt-20 text-white sm:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="fn-display text-[min(12vw,8dvh)] font-semibold leading-[0.98] tracking-[-0.04em] sm:text-[min(7vw,12dvh)]">
                  <WordReveal text="Ready to" />
                  <WordReveal text="Make a Difference?" wordClassName="text-zinc-500" />
                </h2>
                <Reveal delay={0.2}>
                  <p className="mt-4 max-w-md text-base leading-7 text-zinc-400">
                    Start reporting local issues and help your community create awareness.
                  </p>
                </Reveal>
              </div>
              <Reveal delay={0.3}>
                <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
                  <Link
                    href="/signup"
                    className="inline-flex h-14 items-center gap-3 rounded-full bg-white px-9 text-base font-semibold text-[#0C0C0D] transition-colors hover:bg-zinc-200 sm:h-16 sm:px-10"
                  >
                    Get Started <ArrowUpRight className="h-5 w-5" />
                  </Link>
                </motion.div>
              </Reveal>
            </div>

            <div>
              <div className="border-y border-white/12 py-3 text-zinc-600">
                <Marquee duration={35}>
                  <span className="fn-display fn-outline text-[min(14vw,12dvh)] font-semibold uppercase leading-none tracking-[-0.04em]">
                    Report
                  </span>
                  <Dot />
                  <span className="fn-display fn-outline text-[min(14vw,12dvh)] font-semibold uppercase leading-none tracking-[-0.04em]">
                    Verify
                  </span>
                  <Dot />
                  <span className="fn-display fn-outline text-[min(14vw,12dvh)] font-semibold uppercase leading-none tracking-[-0.04em]">
                    Track
                  </span>
                  <Dot />
                </Marquee>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-6 py-6 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-12">
                <div className="col-span-2 md:col-span-1">
                  <p className="fn-display text-2xl font-semibold tracking-[-0.03em]">
                    Fix<span className="text-zinc-500">Near</span>
                  </p>
                  <p className="mt-3 hidden max-w-sm text-sm leading-6 text-zinc-400 md:block">
                    FixNear is a community-powered civic issue reporting platform that combines location-based reporting,
                    AI-assisted evaluation and community participation to make local problems more visible and trackable.
                  </p>
                </div>
                {FOOTER_COLS.map((col, ci) => (
                  <div key={col.title} className={ci === 0 ? "" : ci === 1 ? "" : "col-span-2 md:col-span-1"}>
                    <p className="text-sm font-semibold text-zinc-500">{col.title}</p>
                    <ul className={`mt-3 space-y-2 ${ci === 2 ? "flex flex-wrap gap-x-5 space-y-0 gap-y-2 md:block md:space-y-2" : ""}`}>
                      {col.links.map((l) => (
                        <li key={l}>
                          {l === "Contact" ? (
                            <button onClick={() => setContactOpen(true)} className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </button>
                          ) : l === "Report an Issue" ? (
                            <Link href="/signup" className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </Link>
                          ) : l === "How It Works" ? (
                            <button onClick={() => goTo("#how")} className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </button>
                          ) : l === "Features" ? (
                            <button onClick={() => goTo("#features")} className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </button>
                          ) : l === "Community" || l === "AI Evaluation" ? (
                            <button onClick={() => goTo("#community")} className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </button>
                          ) : (
                            <Link href="/login" className="text-sm text-zinc-300 transition-colors hover:text-white">
                              {l}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/12 pt-4 text-xs text-zinc-500">
                <p>© {new Date().getFullYear()} FixNear. Built for safer, cleaner neighbourhoods.</p>
                <button onClick={() => goToPanel(0, 2.4)} className="shrink-0 transition-colors hover:text-white">
                  Back to top
                </button>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero body (needs panel progress for its slow push-in)              */
/* ------------------------------------------------------------------ */

function HeroBody({ loaded, onCommunity }: { loaded: boolean; onCommunity: () => void }) {
  const local = useContext(PanelCtx);
  const fallback = useMotionValue(0);
  const imgScale = useTransform(local ?? fallback, [0, 1], [1.04, 1.18]);

  return (
    <>
      <motion.div
  className="absolute inset-0"
  style={{
    scale: imgScale,
    background:
      "radial-gradient(ellipse at 50% 0%, #1c1c1c 0%, #0a0a0a 55%, #000000 100%)",
  }}
/>
      <div aria-hidden className="absolute inset-0 bg-[#0C0C0D]/55" />

      <div className="relative z-10 flex h-full flex-col justify-end">
        <div className="mx-auto w-full max-w-[90rem] px-5 pb-5 pt-24 sm:px-8">
          <h1 className="fn-display text-[min(11vw,8dvh)] font-semibold uppercase leading-[0.94] tracking-[-0.04em] text-white sm:text-[min(6.8vw,11dvh)]">
            {HERO_LINES.map((l, i) => (
              <WordReveal
                key={l}
                text={l}
                activeOverride={loaded}
                delay={0.1 + i * 0.25}
                wordClassName={i === 2 ? "text-zinc-500" : ""}
              />
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={loaded ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, ease: EASE, delay: 1 }}
            className="mt-5 hidden max-w-xl text-base leading-7 text-zinc-300 sm:block"
          >
            From potholes and overflowing garbage to water leaks and broken streetlights — report local problems, let AI
            evaluate them, and help your community bring attention to what matters.
          </motion.p>

          <div className="mt-6 grid grid-cols-1 gap-2.5 md:grid-cols-4 md:gap-3">
            {HERO_CARDS.map((c, i) => (
              <motion.a
                key={c.title}
                href="#community"
                onClick={(e) => {
                  e.preventDefault();
                  onCommunity();
                }}
                initial={{ opacity: 0, y: 60 }}
                animate={loaded ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 1, ease: EASE, delay: 1.1 + i * 0.12 }}
                whileHover={{ y: -8 }}
                className="group relative flex items-center gap-4 overflow-hidden rounded-3xl border border-white/10 bg-[#161618] p-2.5 text-white transition-colors hover:border-white/30 md:p-3"
              >
                <Img src={c.img} alt={c.title} className="h-12 w-12 shrink-0 rounded-2xl md:h-20 md:w-20" />
                <div className="min-w-0 flex-1">
                  <p className="fn-display text-sm font-semibold tracking-[-0.015em] md:text-base">{c.title}</p>
                  <p className="mt-0.5 hidden text-xs leading-5 text-zinc-400 md:block">{c.text}</p>
                </div>
                <ArrowUpRight className="mr-1 h-4 w-4 shrink-0 text-zinc-500 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
              </motion.a>
            ))}

            <motion.div
              initial={{ opacity: 0, y: 60 }}
              animate={loaded ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 1, ease: EASE, delay: 1.5 }}
              className="hidden flex-col justify-center rounded-3xl bg-[#E8E7E3] p-5 text-[#0C0C0D] md:flex"
            >
              <p className="fn-display text-5xl font-semibold tracking-[-0.04em]">10K+</p>
              <p className="mt-1 text-sm text-[#52525B]">Community Impact</p>
            </motion.div>
          </div>
        </div>

        {/* looping strip */}
        <div className="border-t border-white/12 py-3 text-white/80">
          <Marquee duration={38}>
            {["Report local issues", "Verify together", "Track resolution"].map((t) => (
              <span key={t} className="flex items-center">
                <span className="fn-display text-sm font-medium tracking-[-0.01em] sm:text-base">{t}</span>
                <Dot />
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </>
  );
}