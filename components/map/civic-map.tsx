"use client";

import dynamic from "next/dynamic";
import { LoaderCircle } from "lucide-react";
import type { MapCanvasProps } from "@/components/map/map-canvas";

const MapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((module) => module.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-100/80 text-xs font-medium text-slate-500">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3.5 py-2">
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          Loading map…
        </span>
      </div>
    ),
  },
);

export function CivicMap({
  className = "h-72 sm:h-80",
  ...props
}: MapCanvasProps & { className?: string }) {
  return (
    <div
      className={`relative z-0 isolate overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100 shadow-sm shadow-slate-900/5 ${className}`}
    >
      <MapCanvas {...props} className="h-full w-full" />
    </div>
  );
}
