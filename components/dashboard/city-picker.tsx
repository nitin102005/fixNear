"use client";

import { useState } from "react";
import {
  citiesForState,
  locationFor,
  STATES,
  type CityLocation,
} from "@/lib/data/locations";

const selectClassName =
  "w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm text-slate-800 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4";

export function CityPicker({
  initial,
  onConfirm,
  onCancel,
  confirmLabel = "Use this city",
}: {
  initial?: CityLocation;
  onConfirm: (location: CityLocation) => void;
  onCancel?: () => void;
  confirmLabel?: string;
}) {
  const start = initial ?? locationFor("Karnataka", "Bengaluru");
  const [state, setState] = useState(start.state);
  const [city, setCity] = useState(start.city);
  const cities = citiesForState(state);

  function handleStateChange(nextState: string) {
    setState(nextState);
    setCity(citiesForState(nextState)[0] ?? "");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-600">
          State
          <select
            className={selectClassName}
            value={state}
            onChange={(event) => handleStateChange(event.target.value)}
          >
            {STATES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-600">
          City
          <select
            className={selectClassName}
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            {cities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/80 px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-white"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onConfirm(locationFor(state, city))}
          className="inline-flex h-10 items-center justify-center rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
