"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import imageCompression from "browser-image-compression";
import { Camera, CheckCircle2, MapPin, Send, VideoOff, X } from "lucide-react";
import { createReportAction, type ReportFormResult } from "@/app/actions/reports";
import { LocationPickerMap, type PickedCoordinates } from "@/components/map/location-picker";
import {
  citiesForState,
  locationFor,
  nearestCity,
  STATES,
} from "@/lib/data/locations";
import {
  formatCoordinates,
  readStoredLocation,
  type LocationSource,
} from "@/lib/data/location-storage";
import { POST_CATEGORIES, type PostCategory } from "@/lib/data/posts";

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
  accuracy?: number;
  source: LocationSource;
};

const DEFAULT_CITY = locationFor("Karnataka", "Bengaluru");

function NameFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className="text-xs font-normal text-[#DC2626]">{message}</span>;
}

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
  const [stateName, setStateName] = useState(DEFAULT_CITY.state);
  const [cityName, setCityName] = useState(DEFAULT_CITY.city);
  const [coordinates, setCoordinates] = useState<ReportCoordinates>({
    lat: DEFAULT_CITY.lat,
    lng: DEFAULT_CITY.lng,
    source: "manual",
  });
  const [formKey, setFormKey] = useState(0);

  const formRef = useRef<HTMLFormElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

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
    const stored = readStoredLocation();
    if (stored) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setStateName(stored.state);
      setCityName(stored.city);
      setCoordinates({
        lat: stored.lat,
        lng: stored.lng,
        accuracy: stored.accuracy,
        source: stored.source,
      });
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Autoplay may be blocked in rare browsers until user interaction.
      });
    }
  }, [cameraOpen]);

  const cityOptions = citiesForState(stateName);

  function selectCity(nextState: string, nextCity: string) {
    const next = locationFor(nextState, nextCity);
    setStateName(next.state);
    setCityName(next.city);
    setCoordinates({ lat: next.lat, lng: next.lng, source: "manual" });
  }

  function handlePick(next: PickedCoordinates) {
    const isGps = typeof next.accuracy === "number" && Number.isFinite(next.accuracy);
    setCoordinates({
      lat: next.lat,
      lng: next.lng,
      accuracy: next.accuracy,
      source: isGps ? "gps" : "map",
    });

    if (isGps) {
      const match = nearestCity(next.lat, next.lng);
      setStateName(match.state);
      setCityName(match.city);
    }
  }

  async function startCamera() {
    if (photos.length >= MAX_PHOTOS || cameraStarting || cameraOpen) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhotoError("Live camera capture is not supported in this browser.");
      return;
    }

    setPhotoError("");
    setCameraStarting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setPhotoError("Camera permission denied or unavailable. Enable camera access to capture live proof.");
    } finally {
      setCameraStarting(false);
    }
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight || compressing) return;
    if (photos.length >= MAX_PHOTOS) return;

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

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) {
        throw new Error("Failed to capture photo frame.");
      }

      const rawFile = new File([blob], `fixnear-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      const compressedBlob = await imageCompression(rawFile, COMPRESSION_OPTIONS);
      const compressedFile = new File(
        [compressedBlob],
        `fixnear-${Date.now()}.webp`,
        { type: "image/webp" },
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
    setSubmitted(null);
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
    formData.set("state", stateName);
    formData.set("city", cityName);
    formData.set("area", String(rawForm.get("area") ?? ""));
    formData.set("locationName", String(rawForm.get("locationName") ?? ""));
    formData.set("latitude", String(coordinates.lat));
    formData.set("longitude", String(coordinates.lng));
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

  if (submitted && submitted.ok) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-6 text-center shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-8">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#059669] text-white">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
          Report sent for verification
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">
          “{submitted.title}” is now visible to neighbours for confirmation and queued for AI
          visual review. Its realness score and AI notes will update shortly.
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            Report another issue
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            Back to feed
          </Link>
          <Link
            href={`/post/${submitted.reportId}`}
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20"
          >
            View report
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      key={formKey}
      ref={formRef}
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-6"
    >
      {formError ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm leading-6 text-[#DC2626]"
        >
          {formError}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Issue title
        <input
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={120}
          placeholder="e.g. Pothole outside the school gate"
          className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
        />
        <NameFieldError message={fieldErrors.title} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Category
        <select
          name="category"
          value={category}
          onChange={(event) => setCategory(event.target.value as PostCategory)}
          className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
        >
          {POST_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <NameFieldError message={fieldErrors.category} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Description
        <textarea
          name="description"
          rows={4}
          required
          maxLength={2000}
          placeholder="What is the issue, and how long has it been there?"
          className="w-full resize-none rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm leading-6 text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
        />
        <NameFieldError message={fieldErrors.description} />
      </label>

      <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-xs leading-5 text-slate-600">
        <input
          type="checkbox"
          name="urgent"
          className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#059669]"
        />
        <span>
          <span className="font-semibold text-slate-800">Mark as urgent</span> — safety risk or
          something blocking traffic or access.
        </span>
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          State
          <select
            value={stateName}
            onChange={(event) => {
              const nextState = event.target.value;
              selectCity(nextState, citiesForState(nextState)[0] ?? "");
            }}
            className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
          >
            {STATES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          City
          <select
            value={cityName}
            onChange={(event) => selectCity(stateName, event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
          >
            {cityOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <NameFieldError message={fieldErrors.city} />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          Area / neighbourhood
          <input
            name="area"
            required
            maxLength={120}
            placeholder="e.g. Indiranagar"
            className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
          />
          <NameFieldError message={fieldErrors.area} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          Landmark / street
          <input
            name="locationName"
            required
            maxLength={160}
            placeholder="e.g. 100 Ft Road signal"
            className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
          />
          <NameFieldError message={fieldErrors.locationName} />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-700">Pin the exact location</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600">
            {formatCoordinates(coordinates.lat, coordinates.lng)}
          </span>
        </div>
        <LocationPickerMap
          value={{ lat: coordinates.lat, lng: coordinates.lng }}
          onChange={handlePick}
        />
        <p className="text-xs leading-5 text-slate-500">
          {coordinates.source === "gps"
            ? `Using your GPS position${
                coordinates.accuracy ? ` (accurate to about ${coordinates.accuracy} m)` : ""
              }.`
            : coordinates.source === "map"
              ? "Using the pin you placed on the map."
              : `Pinned at the centre of ${cityName}. Tap the map, drag the pin, or use your location for an exact spot.`}
        </p>
        <NameFieldError message={fieldErrors.latitude || fieldErrors.longitude} />
      </div>

      <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
        <div className="flex items-center justify-between">
          <span>Live camera proof (1 required, 2 max)</span>
          <span className="text-xs font-normal text-slate-500">
            {photos.length}/{MAX_PHOTOS} captured · WebP ≤ 250KB
          </span>
        </div>

        {!cameraOpen && photos.length < MAX_PHOTOS ? (
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={cameraStarting}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-600 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-60"
          >
            <Camera className="h-5 w-5 text-[#059669]" />
            <span>
              {cameraStarting
                ? "Opening camera…"
                : photos.length === 0
                  ? "Open live camera (gallery uploads disabled)"
                  : "Capture optional 2nd photo"}
            </span>
          </button>
        ) : null}

        {cameraOpen ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="flex items-center justify-between gap-2 bg-slate-900 px-3 py-2.5">
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <VideoOff className="h-3.5 w-3.5" />
                Close
              </button>
              <button
                type="button"
                onClick={() => void captureFrame()}
                disabled={compressing || photos.length >= MAX_PHOTOS}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#059669] px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                <Camera className="h-3.5 w-3.5" />
                {compressing ? "Compressing…" : "Capture photo"}
              </button>
            </div>
          </div>
        ) : null}

        {photoError || fieldErrors.photos ? (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {photoError || fieldErrors.photos}
          </p>
        ) : null}

        {photos.length ? (
          <div className="grid grid-cols-2 gap-2">
            {photos.map((photo, index) => (
              <div
                key={photo.url}
                className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-cover bg-center"
                style={{ backgroundImage: `url("${photo.url}")` }}
              >
                <span className="sr-only">Captured photo {index + 1}</span>
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                  {photo.sizeKb} KB · WebP
                </span>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.url)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/65 text-white backdrop-blur-md transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-xs leading-5 text-slate-600">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
        <span>
          The report will be pinned at {formatCoordinates(coordinates.lat, coordinates.lng)} in{" "}
          {cityName}, {stateName}. Only live camera photos are accepted to prevent stale or fake
          reports.
        </span>
      </div>

      <button
        type="submit"
        disabled={submitting || compressing || photos.length < MIN_PHOTOS}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1E293B] px-6 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 disabled:opacity-70"
      >
        <Send className="h-4 w-4" />
        {submitting ? "Submitting…" : "Submit report"}
      </button>
    </form>
  );
}
