import { nearestCity, type CityLocation } from "@/lib/data/locations";

export const LOCATION_STORAGE_KEY = "fixnear.location.v1";

export type LocationSource = "gps" | "manual" | "map";

/**
 * The viewer's saved position. `city`/`state` are a human label derived from the
 * coordinates, while `lat`/`lng` keep the exact location captured by GPS or a map pin.
 */
export type StoredLocation = CityLocation & {
  source: LocationSource;
  accuracy?: number;
  capturedAt?: number;
};

export type Coordinates = {
  lat: number;
  lng: number;
};

export function hasCoordinates(location: Partial<Coordinates> | null | undefined) {
  if (!location) return false;
  const { lat, lng } = location;
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export function locationFromGps(lat: number, lng: number, accuracy?: number): StoredLocation {
  const match = nearestCity(lat, lng);
  return {
    state: match.state,
    city: match.city,
    lat,
    lng,
    source: "gps",
    accuracy: typeof accuracy === "number" && Number.isFinite(accuracy) ? Math.round(accuracy) : undefined,
    capturedAt: Date.now(),
  };
}

export function locationFromCity(
  city: CityLocation,
  source: LocationSource = "manual",
): StoredLocation {
  return {
    state: city.state,
    city: city.city,
    lat: city.lat,
    lng: city.lng,
    source,
    capturedAt: Date.now(),
  };
}

export function readStoredLocation(): StoredLocation | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocation>;
    if (typeof parsed.state !== "string" || typeof parsed.city !== "string") {
      return null;
    }
    if (!hasCoordinates(parsed)) return null;

    const source: LocationSource =
      parsed.source === "gps" || parsed.source === "map" ? parsed.source : "manual";

    return {
      state: parsed.state,
      city: parsed.city,
      lat: parsed.lat as number,
      lng: parsed.lng as number,
      source,
      accuracy:
        typeof parsed.accuracy === "number" && Number.isFinite(parsed.accuracy)
          ? parsed.accuracy
          : undefined,
      capturedAt:
        typeof parsed.capturedAt === "number" && Number.isFinite(parsed.capturedAt)
          ? parsed.capturedAt
          : undefined,
    };
  } catch {
    return null;
  }
}

export function saveStoredLocation(location: StoredLocation) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Private browsing or storage disabled: keep the in-memory location only.
  }
}

export function formatCoordinates(lat: number, lng: number) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
