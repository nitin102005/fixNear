"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import imageCompression from "browser-image-compression";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  Camera,
  Check,
  Construction,
  Droplets,
  FileText,
  Lightbulb,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  VideoOff,
  X,
  type LucideIcon,
} from "lucide-react";
import { createReportAction, type ReportFormResult } from "@/app/actions/reports";
import { LocationPickerMap } from "@/components/map/location-picker";
import { nearestCity } from "@/lib/data/locations";
import {
  formatCoordinates,
  locationFromGps,
  saveStoredLocation,
} from "@/lib/data/location-storage";
import { POST_CATEGORIES, type PostCategory } from "@/lib/data/posts";

/* ------------------------------------------------------------------ */
/* constants                                                          */
/* ------------------------------------------------------------------ */

const MIN_PHOTOS = 1;
const MAX_PHOTOS = 2;

const COMPRESSION_OPTIONS = {
  maxSizeMB: 0.25,
  maxWidthOrHeight: 1280,
  useWebWorker: true,
  fileType: "image/webp" as const,
  initialQuality: 0.75,
};

type SelectedPhoto = {
  file: File;
  url: string;
  sizeKb: number;
};

type ReportCoordinates = {
  lat: number;
  lng: number;
  accuracy: number;
};

const GPS_TARGET_ACCURACY_M = 20;
const GPS_MAX_ACCURACY_M = 100;
const GPS_SAMPLE_WINDOW_MS = 8000;
const GPS_TIMEOUT_MS = 15000;

const HERO_GRADIENT =
  "radial-gradient(ellipse at 50% 0%, #1c1c1c 0%, #0a0a0a 55%, #000000 100%)";

const EASE = [0.22, 1, 0.36, 1] as const;

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Roads: Construction,
  Garbage: Trash2,
  Water: Droplets,
  Streetlights: Lightbulb,
};

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 outline-none ring-emerald-500/20 transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-500 focus:bg-white focus:ring-4";

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/* ------------------------------------------------------------------ */
/* small building blocks                                              */
/* ------------------------------------------------------------------ */

function NameFieldError({ message }: { message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.span
          key={message}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="flex items-center gap-1 text-xs font-medium text-[#DC2626]"
        >
          <TriangleAlert className="h-3 w-3" />
          {message}
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

function Field({
  label,
  counter,
  error,
  children,
}: {
  label: string;
  counter?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-center justify-between text-[13px] font-semibold text-slate-700">
        {label}
        {counter ? (
          <span className="text-[11px] font-medium tabular-nums text-slate-400">{counter}</span>
        ) : null}
      </span>
      {children}
      <NameFieldError message={error} />
    </label>
  );
}

function SectionCard({
  index,
  title,
  subtitle,
  done,
  children,
}: {
  index: number;
  title: string;
  subtitle: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <motion.section
      variants={itemVariants}
      className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-6"
    >
      <div className="mb-5 flex items-center gap-3">
        <motion.span
          animate={{
            backgroundColor: done ? "#059669" : "#1E293B",
            scale: done ? [1, 1.18, 1] : 1,
          }}
          transition={{ duration: 0.4 }}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
        >
          {done ? <Check className="h-4 w-4" strokeWidth={3} /> : `0${index}`}
        </motion.span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>
          <p className="text-xs leading-5 text-slate-500">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </motion.section>
  );
}

function ProgressRing({ progress }: { progress: number }) {
  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90">
        <circle cx="28" cy="28" r="23" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
        <motion.circle
          cx="28"
          cy="28"
          r="23"
          fill="none"
          stroke="#34d399"
          strokeWidth="4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: progress }}
          transition={{ duration: 0.7, ease: EASE }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums text-white">
        {Math.round(progress * 100)}%
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* success screen                                                     */
/* ------------------------------------------------------------------ */

function SuccessCard({
  title,
  reportId,
  onReset,
}: {
  title: string;
  reportId: string;
  onReset: () => void;
}) {
  const particles = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const radius = 70 + (i % 3) * 22;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, i };
  });

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="relative overflow-hidden rounded-3xl p-8 text-center text-white shadow-xl shadow-slate-900/20 sm:p-10"
        style={{ background: HERO_GRADIENT }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-1/3 rounded-full bg-emerald-500/25 blur-3xl"
        />

        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          {particles.map((p) => (
            <motion.span
              key={p.i}
              aria-hidden
              initial={{ x: 0, y: 0, opacity: 1, scale: 0 }}
              animate={{ x: p.x, y: p.y, opacity: 0, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.35, ease: "easeOut" }}
              className={`absolute h-1.5 w-1.5 rounded-full ${
                p.i % 2 ? "bg-emerald-400" : "bg-white"
              }`}
            />
          ))}
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
            className="absolute inset-0 rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/40"
          />
          <svg viewBox="0 0 52 52" className="relative h-14 w-14">
            <motion.circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke="#34d399"
              strokeWidth="3"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
            />
            <motion.path
              d="M15 27 l8 8 l14 -16"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.6, ease: EASE }}
            />
          </svg>
        </div>

        <h2 className="relative mt-6 text-2xl font-semibold tracking-tight">
          Report sent for verification
        </h2>
        <p className="relative mx-auto mt-2 max-w-sm text-sm leading-6 text-white/65">
          “{title}” is now visible to neighbours for confirmation and queued for AI visual review.
          Its realness score and AI notes will update shortly.
        </p>

        <div className="relative mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <Link
            href={`/post/${reportId}`}
            className="group inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#059669] px-6 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/30"
          >
            View report
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-11 items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            Report another
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            Back to feed
          </Link>
        </div>
      </motion.div>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------ */
/* main form                                                          */
/* ------------------------------------------------------------------ */

export function ReportForm() {
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<ReportFormResult | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PostCategory>("Roads");
  const [coordinates, setCoordinates] = useState<ReportCoordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"locating" | "ready" | "denied" | "error">(
    "locating",
  );
  const [gpsError, setGpsError] = useState("");
  const [gpsAttempt, setGpsAttempt] = useState(0);
  const [refiningLocation, setRefiningLocation] = useState(false);
  const [formKey, setFormKey] = useState(0);

  // UI-only state (progress, counters, flash, toggle)
  const [urgent, setUrgent] = useState(false);
  const [meta, setMeta] = useState({ descLen: 0, area: false, landmark: false });
  const [flash, setFlash] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);

  const attachStreamToVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    const stream = streamRef.current;
    if (!video || !stream) return;

    // Ensure iOS Safari plays inline without forcing fullscreen.
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.muted = true;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void video.play().catch(() => {
      // Some mobile webviews wait for metadata before allowing play().
    });
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!("geolocation" in navigator)) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setGpsStatus("error");
      setGpsError("Your browser does not support live location. Use a browser with GPS access to report.");
      setRefiningLocation(false);
      /* eslint-enable react-hooks/set-state-in-effect */
      return;
    }

    let cancelled = false;
    let watchId: number | null = null;
    let sampleTimer: number | null = null;
    let best: ReportCoordinates | null = null;

    const stopWatch = (updateUi = true) => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (sampleTimer !== null) {
        window.clearTimeout(sampleTimer);
        sampleTimer = null;
      }
      if (updateUi && !cancelled) {
        setRefiningLocation(false);
      }
    };

    const onPosition = (position: GeolocationPosition) => {
      if (cancelled) return;
      const { latitude: lat, longitude: lng, accuracy } = position.coords;
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        !Number.isFinite(accuracy) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        (lat === 0 && lng === 0)
      ) {
        return;
      }

      // Keep sampling until the best available fix is found.
      if (best && accuracy >= best.accuracy) return;

      const next = { lat, lng, accuracy };
      best = next;
      setCoordinates(next);
      setGpsStatus("ready");
      setGpsError("");
      saveStoredLocation(locationFromGps(lat, lng, accuracy));

      if (accuracy <= GPS_TARGET_ACCURACY_M) {
        stopWatch();
      }
    };

    const onError = (positionError: GeolocationPositionError) => {
      if (cancelled) return;
      // If we already have a reading, keep the best one instead of dropping it.
      if (best) {
        stopWatch();
        return;
      }

      stopWatch(false);
      setGpsStatus(
        positionError.code === positionError.PERMISSION_DENIED ? "denied" : "error",
      );
      setGpsError(
        positionError.code === positionError.PERMISSION_DENIED
          ? "Location permission is blocked. Allow location access in your browser settings, then retry."
          : positionError.code === positionError.TIMEOUT
            ? "Getting your GPS location timed out. Move to an open area and retry."
            : "Your current location could not be detected. Move to an open area and retry.",
      );
      setRefiningLocation(false);
    };

    setCoordinates(null);
    setGpsStatus("locating");
    setGpsError("");
    setRefiningLocation(true);

    watchId = navigator.geolocation.watchPosition(onPosition, onError, {
      enableHighAccuracy: true,
      timeout: GPS_TIMEOUT_MS,
      maximumAge: 0,
    });

    // Sample several readings and keep the most accurate one.
    sampleTimer = window.setTimeout(() => {
      if (cancelled) return;
      if (best) {
        stopWatch();
        return;
      }
      stopWatch(false);
      setGpsStatus("error");
      setGpsError(
        "We could not get a GPS fix. Move near a window or outdoors, then tap Retry current location.",
      );
      setRefiningLocation(false);
    }, GPS_SAMPLE_WINDOW_MS);

    return () => {
      cancelled = true;
      stopWatch(false);
    };
  }, [gpsAttempt]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      attachStreamToVideo(videoRef.current);
    }
  }, [cameraOpen, attachStreamToVideo]);

  function refreshLocation() {
    setGpsAttempt((attempt) => attempt + 1);
  }

  function handleFormInput(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    if (target.name === "description") {
      setMeta((m) => ({ ...m, descLen: target.value.length }));
    } else if (target.name === "area") {
      setMeta((m) => ({ ...m, area: target.value.trim().length > 0 }));
    } else if (target.name === "locationName") {
      setMeta((m) => ({ ...m, landmark: target.value.trim().length > 0 }));
    }
  }

  const compressAndAddPhoto = useCallback(
    async (rawFile: File) => {
      const compressedBlob = await imageCompression(rawFile, COMPRESSION_OPTIONS);
      const outputType = compressedBlob.type || "image/webp";
      const ext =
        outputType === "image/webp"
          ? "webp"
          : outputType === "image/png"
            ? "png"
            : "jpg";
      const compressedFile = new File(
        [compressedBlob],
        `fixnear-${Date.now()}.${ext}`,
        { type: outputType },
      );

      const url = URL.createObjectURL(compressedFile);
      const sizeKb = Math.max(1, Math.round(compressedFile.size / 1024));

      setPhotos((current) => {
        const next = [...current, { file: compressedFile, url, sizeKb }].slice(0, MAX_PHOTOS);
        if (next.length >= MAX_PHOTOS) {
          stopCamera();
        }
        return next;
      });
    },
    [stopCamera],
  );

  function openNativeCamera() {
    if (photos.length >= MAX_PHOTOS || compressing) return;
    setPhotoError("");
    nativeCameraInputRef.current?.click();
  }

  async function handleNativeCameraFile(file: File | undefined) {
    if (!file || photos.length >= MAX_PHOTOS || compressing) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please capture a valid image using your camera.");
      return;
    }

    setPhotoError("");
    setCompressing(true);
    try {
      await compressAndAddPhoto(file);
    } catch {
      setPhotoError("Could not process the captured photo. Please try again.");
    } finally {
      setCompressing(false);
    }
  }

  function cameraErrorMessage(error: unknown) {
    const name = error instanceof Error ? error.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Camera permission was blocked. Allow camera access in browser settings, or tap 'Use phone camera app' below.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No camera was found on this device. Tap 'Use phone camera app' below if available.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Your camera is busy in another app. Close it and retry, or tap 'Use phone camera app' below.";
    }
    if (name === "SecurityError") {
      return "Live camera requires HTTPS on mobile. Tap 'Use phone camera app' below to capture a live photo.";
    }
    return "Could not open the live viewfinder on this browser. Tap 'Use phone camera app' below to capture a photo.";
  }

  async function startCamera() {
    if (photos.length >= MAX_PHOTOS || cameraStarting || cameraOpen) return;

    const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.getUserMedia || (typeof window !== "undefined" && !window.isSecureContext)) {
      setPhotoError(
        "Inline camera is unavailable on this browser or connection (HTTPS is required). Opening your device camera instead…",
      );
      openNativeCamera();
      return;
    }

    setPhotoError("");
    setCameraStarting(true);

    const constraintAttempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      },
      {
        video: { facingMode: "environment" },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let stream: MediaStream | null = null;
    let lastError: unknown = null;

    for (const constraints of constraintAttempts) {
      try {
        stream = await mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
          break;
        }
      }
    }

    if (!stream) {
      setPhotoError(cameraErrorMessage(lastError));
      setCameraStarting(false);
      return;
    }

    streamRef.current = stream;
    setCameraOpen(true);
    setCameraStarting(false);
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (compressing || photos.length >= MAX_PHOTOS) return;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      setPhotoError("Camera is still starting up. Wait a moment and tap capture again.");
      return;
    }

    setPhotoError("");
    setCompressing(true);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Could not initialize camera canvas.");
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // shutter flash (UI only)
      setFlash(true);
      window.setTimeout(() => setFlash(false), 180);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) {
        throw new Error("Failed to capture photo frame.");
      }

      const rawFile = new File([blob], `fixnear-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      await compressAndAddPhoto(rawFile);
    } catch {
      setPhotoError("Could not capture and compress the photo. Please try again.");
    } finally {
      setCompressing(false);
    }
  }

  function removePhoto(url: string) {
    URL.revokeObjectURL(url);
    setPhotos((current) => current.filter((item) => item.url !== url));
    setPhotoError("");
  }

  function resetForm() {
    stopCamera();
    photos.forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos([]);
    setPhotoError("");
    setFormError("");
    setFieldErrors({});
    setTitle("");
    setCategory("Roads");
    setUrgent(false);
    setMeta({ descLen: 0, area: false, landmark: false });
    setSubmitted(null);
    setCoordinates(null);
    setGpsAttempt((attempt) => attempt + 1);
    setFormKey((key) => key + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || compressing) return;

    if (photos.length < MIN_PHOTOS) {
      setPhotoError("Capture at least 1 live photo using your camera.");
      setFormError("A live camera photo is required before submitting.");
      return;
    }

    if (!coordinates || gpsStatus !== "ready") {
      setFormError(
        "Wait for your live GPS location to be detected. Reports can only be filed from where you are right now.",
      );
      return;
    }

    if (!Number.isFinite(coordinates.accuracy) || coordinates.accuracy > GPS_MAX_ACCURACY_M) {
      setFormError(
        `Your GPS accuracy is too low (${Math.round(coordinates.accuracy)} m). Move outdoors or near a window, then tap Refresh location.`,
      );
      return;
    }

    const detected = nearestCity(coordinates.lat, coordinates.lng);

    stopCamera();
    setFormError("");
    setFieldErrors({});
    setSubmitting(true);

    const rawForm = new FormData(event.currentTarget);
    const formData = new FormData();
    formData.set("title", title);
    formData.set("category", category);
    formData.set("description", String(rawForm.get("description") ?? ""));
    formData.set("urgent", rawForm.get("urgent") === "on" ? "true" : "false");
    formData.set("state", detected.state);
    formData.set("city", detected.city);
    formData.set("area", String(rawForm.get("area") ?? ""));
    formData.set("locationName", String(rawForm.get("locationName") ?? ""));
    formData.set("latitude", String(coordinates.lat));
    formData.set("longitude", String(coordinates.lng));
    formData.set("accuracy", String(coordinates.accuracy));
    photos.forEach((photo) => formData.append("photos", photo.file, photo.file.name));

    const result = await createReportAction(formData);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    photos.forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos([]);
    setSubmitted(result);
  }

  /* ---------------- derived UI state ---------------- */

  const detectedCity = coordinates ? nearestCity(coordinates.lat, coordinates.lng) : null;
  const gpsReady =
    coordinates !== null &&
    gpsStatus === "ready" &&
    Number.isFinite(coordinates.accuracy) &&
    coordinates.accuracy <= GPS_MAX_ACCURACY_M;

  const checks = [
    title.trim().length > 0,
    meta.descLen > 0,
    meta.area,
    meta.landmark,
    gpsReady,
    photos.length >= MIN_PHOTOS,
  ];
  const progress = checks.filter(Boolean).length / checks.length;
  const detailsDone = checks[0] && checks[1];
  const locationDone = checks[2] && checks[3] && checks[4];
  const proofDone = checks[5];
  const canSubmit =
    !submitting && !compressing && gpsReady && photos.length >= MIN_PHOTOS;

  if (submitted && submitted.ok) {
    return (
      <SuccessCard title={submitted.title} reportId={submitted.reportId} onReset={resetForm} />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.form
        key={formKey}
        ref={formRef}
        onSubmit={handleSubmit}
        onInput={handleFormInput}
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="flex flex-col gap-4"
      >
        {/* ---------- hero header ---------- */}
        <motion.header
          variants={itemVariants}
          className="relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-slate-900/15 sm:p-7"
          style={{ background: HERO_GRADIENT }}
        >
          <motion.div
            aria-hidden
            animate={{ scale: [1, 1.15, 1], opacity: [0.25, 0.4, 0.25] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-emerald-500 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
              maskImage: "radial-gradient(ellipse at 70% 0%, black 0%, transparent 70%)",
              WebkitMaskImage: "radial-gradient(ellipse at 70% 0%, black 0%, transparent 70%)",
            }}
          />

          <div className="relative flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                New report
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Report an issue
              </h1>
              <p className="mt-2 max-w-sm text-sm leading-6 text-white/65">
                Snap a live photo from your current location and your neighbours will help verify it.
              </p>
            </div>
            <ProgressRing progress={progress} />
          </div>

          <div className="relative mt-5 flex flex-wrap gap-2">
            {[
              { label: "Details", done: detailsDone },
              { label: "Location", done: locationDone },
              { label: "Proof", done: proofDone },
            ].map((step) => (
              <span
                key={step.label}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors duration-300 ${
                  step.done
                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                    : "border-white/10 bg-white/5 text-white/50"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                    step.done ? "bg-emerald-400" : "bg-white/30"
                  }`}
                />
                {step.label}
              </span>
            ))}
          </div>
        </motion.header>

        <AnimatePresence initial={false}>
          {formError ? (
            <motion.p
              key="form-error"
              role="alert"
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-start gap-2 overflow-hidden rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm leading-6 text-[#DC2626]"
            >
              <TriangleAlert className="mt-1 h-4 w-4 shrink-0" />
              {formError}
            </motion.p>
          ) : null}
        </AnimatePresence>

        {/* ---------- 01 details ---------- */}
        <SectionCard
          index={1}
          title="What's the issue?"
          subtitle="A clear title and category help it get fixed faster."
          done={detailsDone}
        >
          <Field label="Issue title" counter={`${title.length}/120`} error={fieldErrors.title}>
            <input
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={120}
              placeholder="e.g. Pothole outside the school gate"
              className={inputClass}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-slate-700">Category</span>
            <input type="hidden" name="category" value={category} />
            <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
              {POST_CATEGORIES.map((item) => {
                const active = category === item;
                const Icon = CATEGORY_ICONS[item] ?? Sparkles;
                return (
                  <motion.button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(item)}
                    whileTap={{ scale: 0.95 }}
                    className={`relative inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      active
                        ? "border-[#1E293B] text-white"
                        : "border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-slate-900"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="category-active"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#1E293B]"
                      />
                    ) : null}
                    <Icon
                      className={`relative h-3.5 w-3.5 ${active ? "text-emerald-400" : "text-slate-400"}`}
                    />
                    <span className="relative">{item}</span>
                  </motion.button>
                );
              })}
            </div>
            <NameFieldError message={fieldErrors.category} />
          </div>

          <Field
            label="Description"
            counter={`${meta.descLen}/2000`}
            error={fieldErrors.description}
          >
            <textarea
              name="description"
              rows={4}
              required
              maxLength={2000}
              placeholder="What is the issue, and how long has it been there?"
              className={`${inputClass} resize-none leading-6`}
            />
          </Field>

          {/* urgent switch */}
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 transition-colors duration-300 ${
              urgent ? "border-red-200 bg-red-50/80" : "border-slate-200/80 bg-slate-50/70"
            }`}
          >
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                urgent ? "bg-[#DC2626] text-white" : "bg-white text-slate-400"
              }`}
            >
              <TriangleAlert className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 text-xs leading-5 text-slate-600">
              <span className="block text-sm font-semibold text-slate-800">Mark as urgent</span>
              Safety risk, or something blocking traffic or access.
            </span>
            <input
              type="checkbox"
              name="urgent"
              checked={urgent}
              onChange={(event) => setUrgent(event.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/30 ${
                urgent ? "bg-[#DC2626]" : "bg-slate-300"
              }`}
            >
              <motion.span
                animate={{ x: urgent ? 20 : 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-md"
              />
            </span>
          </label>
        </SectionCard>

        {/* ---------- 02 location ---------- */}
        <SectionCard
          index={2}
          title="Where are you?"
          subtitle="Reports use your live GPS position, so the location stays locked while you file it."
          done={locationDone}
        >
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span
                  className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    gpsReady
                      ? "bg-emerald-50 text-[#059669]"
                      : gpsStatus === "denied" || gpsStatus === "error"
                        ? "bg-red-50 text-[#DC2626]"
                        : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  {gpsStatus === "locating" || refiningLocation ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <LocateFixed className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Current location
                  </p>
                  {coordinates ? (
                    <>
                      <p className="mt-0.5 text-sm font-semibold text-slate-800">
                        {detectedCity ? `${detectedCity.city}, ${detectedCity.state}` : "Live GPS position"}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {formatCoordinates(coordinates.lat, coordinates.lng)} · ±
                        {Math.round(coordinates.accuracy)} m
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-sm text-slate-600">
                      {gpsStatus === "locating" || refiningLocation
                        ? "Finding your live GPS position…"
                        : "No live location detected yet."}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={refreshLocation}
                disabled={refiningLocation || gpsStatus === "locating"}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-emerald-300 hover:text-[#059669] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {refiningLocation || gpsStatus === "locating" ? (
                  <>
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    Refining…
                  </>
                ) : (
                  <>
                    <LocateFixed className="h-3.5 w-3.5" />
                    Refresh location
                  </>
                )}
              </button>
            </div>

            {gpsError ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-xs leading-5 text-[#DC2626]"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {gpsError}
              </p>
            ) : coordinates && coordinates.accuracy > GPS_MAX_ACCURACY_M ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs leading-5 text-amber-800"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Your location is only accurate to about {Math.round(coordinates.accuracy)} m. Move outdoors or near a window, then tap Refresh location before submitting.
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Area / neighbourhood" error={fieldErrors.area}>
              <input
                name="area"
                required
                maxLength={120}
                placeholder="e.g. Indiranagar"
                className={inputClass}
              />
            </Field>
            <Field label="Landmark / street" error={fieldErrors.locationName}>
              <input
                name="locationName"
                required
                maxLength={160}
                placeholder="e.g. 100 Ft Road signal"
                className={inputClass}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-slate-700">
                Live GPS map
              </span>
              {coordinates ? (
                <motion.span
                  key={`${coordinates.lat}-${coordinates.lng}`}
                  initial={{ scale: 0.92, backgroundColor: "#d1fae5" }}
                  animate={{ scale: 1, backgroundColor: "#f1f5f9" }}
                  transition={{ duration: 0.6 }}
                  className="rounded-full px-2.5 py-1 font-mono text-[11px] text-slate-600"
                >
                  {formatCoordinates(coordinates.lat, coordinates.lng)}
                </motion.span>
              ) : null}
            </div>

            {coordinates ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-inner shadow-slate-900/5 ring-4 ring-white/60">
                <LocationPickerMap
                  value={{ lat: coordinates.lat, lng: coordinates.lng }}
                  readOnly
                  accuracy={coordinates.accuracy}
                  onRefresh={refreshLocation}
                  refreshing={refiningLocation}
                />
              </div>
            ) : (
              <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 text-center text-xs text-slate-500 sm:h-64">
                <LocateFixed className="h-5 w-5 text-slate-400" />
                The map appears once your live GPS position is detected.
              </div>
            )}

            <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
              <LocateFixed
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  gpsReady ? "text-[#059669]" : "text-slate-400"
                }`}
              />
              <span>
                {coordinates
                  ? `Locked to your live GPS position (accurate to about ${Math.round(coordinates.accuracy)} m). You cannot move the pin or pick another city while reporting. If it looks off, tap Refresh location.`
                  : "Allow location access so FixNear can detect where you are. Reporting from anywhere else is not allowed."}
              </span>
            </p>
            <NameFieldError
              message={fieldErrors.latitude || fieldErrors.longitude || fieldErrors.accuracy}
            />
          </div>
        </SectionCard>

        {/* ---------- 03 proof ---------- */}
        <SectionCard
          index={3}
          title="Show us"
          subtitle="Live camera only, so every report stays fresh and real."
          done={proofDone}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-slate-700">
              Live camera proof (1 required, 2 max)
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              {Array.from({ length: MAX_PHOTOS }).map((_, i) => (
                <motion.span
                  key={i}
                  animate={{
                    backgroundColor: i < photos.length ? "#059669" : "#cbd5e1",
                    scale: i < photos.length ? [1, 1.5, 1] : 1,
                  }}
                  className="h-2 w-2 rounded-full"
                />
              ))}
              <span className="tabular-nums">
                {photos.length}/{MAX_PHOTOS} · WebP ≤ 250KB
              </span>
            </span>
          </div>

          {/* Camera-only native fallback input (no gallery selection on mobile via capture="environment") */}
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              void handleNativeCameraFile(file);
              event.target.value = "";
            }}
          />

          <AnimatePresence initial={false}>
            {!cameraOpen && photos.length < MAX_PHOTOS ? (
              <motion.div
                key="open-camera"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="flex flex-col gap-2"
              >
                <motion.button
                  type="button"
                  onClick={() => void startCamera()}
                  disabled={cameraStarting || compressing}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  className="group relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-9 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 disabled:opacity-60"
                >
                  <span className="relative inline-flex h-14 w-14 items-center justify-center">
                    <motion.span
                      aria-hidden
                      animate={{ scale: [1, 1.5], opacity: [0.35, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                      className="absolute inset-0 rounded-full bg-[#059669]"
                    />
                    <span className="relative inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#059669] text-white shadow-lg shadow-emerald-600/30 transition-transform group-hover:scale-105">
                      {cameraStarting || compressing ? (
                        <LoaderCircle className="h-6 w-6 animate-spin" />
                      ) : (
                        <Camera className="h-6 w-6" />
                      )}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {cameraStarting
                      ? "Opening camera…"
                      : compressing
                        ? "Compressing photo…"
                        : photos.length === 0
                          ? "Open live camera"
                          : "Capture optional 2nd photo"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {photos.length === 0 ? "Gallery uploads are disabled" : "Add another angle if it helps"}
                  </span>
                </motion.button>

                <button
                  type="button"
                  onClick={openNativeCamera}
                  disabled={compressing}
                  className="inline-flex h-10 items-center justify-center gap-1.5 self-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:text-[#059669] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Use phone camera app
                </button>
              </motion.div>
            ) : null}

            {cameraOpen ? (
              <motion.div
                key="viewfinder"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-xl shadow-slate-900/20"
              >
                <div className="relative">
                  <video
                    ref={attachStreamToVideo}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={(event) => {
                      void event.currentTarget.play().catch(() => {});
                    }}
                    className="aspect-[4/3] w-full object-cover"
                  />

                  {/* rule-of-thirds grid */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-25"
                    style={{
                      backgroundImage:
                        "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
                      backgroundSize: "33.333% 33.333%",
                    }}
                  />

                  {/* corner brackets */}
                  {[
                    "left-3 top-3 border-l-2 border-t-2 rounded-tl-lg",
                    "right-3 top-3 border-r-2 border-t-2 rounded-tr-lg",
                    "bottom-3 left-3 border-b-2 border-l-2 rounded-bl-lg",
                    "bottom-3 right-3 border-b-2 border-r-2 rounded-br-lg",
                  ].map((pos) => (
                    <span
                      key={pos}
                      aria-hidden
                      className={`pointer-events-none absolute h-6 w-6 border-emerald-400 ${pos}`}
                    />
                  ))}

                  {/* live badge */}
                  <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                    <motion.span
                      animate={{ opacity: [1, 0.25, 1] }}
                      transition={{ duration: 1.4, repeat: Infinity }}
                      className="h-1.5 w-1.5 rounded-full bg-red-500"
                    />
                    Live
                  </span>

                  {/* shutter flash */}
                  <AnimatePresence>
                    {flash ? (
                      <motion.span
                        aria-hidden
                        initial={{ opacity: 0.9 }}
                        animate={{ opacity: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="pointer-events-none absolute inset-0 bg-white"
                      />
                    ) : null}
                  </AnimatePresence>
                </div>

                <div className="grid grid-cols-3 items-center bg-slate-950 px-4 py-4">
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex h-9 items-center gap-1.5 justify-self-start rounded-full border border-white/20 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                  >
                    <VideoOff className="h-3.5 w-3.5" />
                    Close
                  </button>

                  <motion.button
                    type="button"
                    onClick={() => void captureFrame()}
                    disabled={compressing || photos.length >= MAX_PHOTOS}
                    aria-label={compressing ? "Compressing photo" : "Capture photo"}
                    whileTap={{ scale: 0.88 }}
                    className="inline-flex h-16 w-16 items-center justify-center justify-self-center rounded-full border-4 border-white p-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/50 disabled:opacity-60"
                  >
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                      {compressing ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}
                    </span>
                  </motion.button>

                  <span className="justify-self-end text-xs font-medium tabular-nums text-white/60">
                    {photos.length}/{MAX_PHOTOS}
                  </span>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {photoError || fieldErrors.photos ? (
              <motion.p
                key="photo-error"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-start gap-1.5 text-xs font-medium text-[#DC2626]"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {photoError || fieldErrors.photos}
              </motion.p>
            ) : null}
          </AnimatePresence>

          {photos.length ? (
            <div className="grid grid-cols-2 gap-3">
              <AnimatePresence initial={false} mode="popLayout">
                {photos.map((photo, index) => (
                  <motion.div
                    key={photo.url}
                    layout
                    initial={{ opacity: 0, scale: 0.85, rotate: -2 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ type: "spring", stiffness: 300, damping: 26 }}
                    className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-cover bg-center shadow-md shadow-slate-900/10"
                    style={{ backgroundImage: `url("${photo.url}")` }}
                  >
                    <span className="sr-only">Captured photo {index + 1}</span>
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent"
                    />
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                      {photo.sizeKb} KB · WebP
                    </span>
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.url)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-all hover:scale-110 hover:bg-[#DC2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : null}
        </SectionCard>

        {/* ---------- summary + submit ---------- */}
        <motion.div variants={itemVariants} className="flex flex-col gap-3">
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3.5 text-xs leading-5 text-slate-600 backdrop-blur-md">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669]">
              <MapPin className="h-4 w-4" />
            </span>
            <span className="pt-1">
              {coordinates ? (
                <>
                  The report will be pinned at{" "}
                  <span className="font-mono font-medium text-slate-800">
                    {formatCoordinates(coordinates.lat, coordinates.lng)}
                  </span>
                  {detectedCity ? ` in ${detectedCity.city}, ${detectedCity.state}` : ""}. This
                  location is locked to your live GPS position. Only live camera photos are accepted
                  to prevent stale or fake reports.
                </>
              ) : (
                "Waiting for your live GPS location. Reports can only be filed from where you are right now."
              )}
            </span>
          </div>

          <motion.button
            type="submit"
            disabled={!canSubmit}
            whileHover={canSubmit ? { y: -2 } : undefined}
            whileTap={canSubmit ? { scale: 0.98 } : undefined}
            className={`group relative inline-flex h-14 items-center justify-center gap-2 overflow-hidden rounded-full px-6 text-sm font-semibold text-white transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/30 disabled:cursor-not-allowed ${
              canSubmit
                ? "bg-gradient-to-r from-[#059669] to-emerald-500 shadow-lg shadow-emerald-600/30"
                : "bg-[#1E293B] opacity-80"
            }`}
          >
            {canSubmit ? (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-[420%]"
              />
            ) : null}
            <span className="relative inline-flex items-center gap-2">
              {submitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  Submit report
                </>
              )}
            </span>
          </motion.button>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
            {photos.length < MIN_PHOTOS ? (
              <>
                <FileText className="h-3.5 w-3.5" />
                Capture a live photo to enable submit
              </>
            ) : !gpsReady ? (
              <>
                <LocateFixed className="h-3.5 w-3.5" />
                Waiting for an accurate live GPS fix
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                Ready to send for neighbour verification
              </>
            )}
          </p>
        </motion.div>
      </motion.form>
    </MotionConfig>
  );
}