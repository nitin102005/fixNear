export type CityLocation = {
  state: string;
  city: string;
  lat: number;
  lng: number;
};

export const LOCATIONS: CityLocation[] = [
  { state: "Karnataka", city: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { state: "Karnataka", city: "Mysuru", lat: 12.2958, lng: 76.6394 },
  { state: "Karnataka", city: "Mangaluru", lat: 12.9141, lng: 74.856 },
  { state: "Maharashtra", city: "Mumbai", lat: 19.076, lng: 72.8777 },
  { state: "Maharashtra", city: "Pune", lat: 18.5204, lng: 73.8567 },
  { state: "Maharashtra", city: "Nagpur", lat: 21.1458, lng: 79.0882 },
  { state: "Delhi", city: "New Delhi", lat: 28.6139, lng: 77.209 },
  { state: "Tamil Nadu", city: "Chennai", lat: 13.0827, lng: 80.2707 },
  { state: "Tamil Nadu", city: "Coimbatore", lat: 11.0168, lng: 76.9558 },
  { state: "Telangana", city: "Hyderabad", lat: 17.385, lng: 78.4867 },
  { state: "Gujarat", city: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
  { state: "Gujarat", city: "Surat", lat: 21.1702, lng: 72.8311 },
  { state: "West Bengal", city: "Kolkata", lat: 22.5726, lng: 88.3639 },
  { state: "Rajasthan", city: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { state: "Uttar Pradesh", city: "Lucknow", lat: 26.8467, lng: 80.9462 },
  { state: "Uttar Pradesh", city: "Noida", lat: 28.5355, lng: 77.391 },
  { state: "Kerala", city: "Kochi", lat: 9.9312, lng: 76.2673 },
  { state: "Kerala", city: "Thiruvananthapuram", lat: 8.5241, lng: 76.9366 },
  { state: "Haryana", city: "Gurugram", lat: 28.4595, lng: 77.0266 },
  { state: "Punjab", city: "Ludhiana", lat: 30.901, lng: 75.8573 },
];

export const STATES = Array.from(new Set(LOCATIONS.map((item) => item.state))).sort();

export function citiesForState(state: string) {
  return LOCATIONS.filter((item) => item.state === state).map((item) => item.city);
}

export function locationFor(state: string, city: string): CityLocation {
  return (
    LOCATIONS.find((item) => item.state === state && item.city === city) ?? LOCATIONS[0]
  );
}

/** Rough nearest-city match used after browser geolocation succeeds. */
export function nearestCity(lat: number, lng: number): CityLocation {
  let best = LOCATIONS[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const item of LOCATIONS) {
    const dLat = item.lat - lat;
    const dLng = (item.lng - lng) * Math.cos(((lat + item.lat) / 2) * (Math.PI / 180));
    const distance = dLat * dLat + dLng * dLng;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = item;
    }
  }

  return best;
}
