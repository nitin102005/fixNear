import Link from "next/link";
import { MapPinCheck } from "lucide-react";

export function BrandMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8 rounded-xl" : "h-10 w-10 rounded-2xl";
  return (
    <span
      className={`inline-flex ${box} items-center justify-center bg-[#1E293B] text-white shadow-sm shadow-slate-900/15`}
    >
      <MapPinCheck className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} strokeWidth={2.2} />
    </span>
  );
}

export function Brand({
  href = "/",
  size = "md",
}: {
  href?: string;
  size?: "sm" | "md";
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <BrandMark size={size} />
      <span
        className={`font-semibold tracking-tight text-slate-900 ${
          size === "sm" ? "text-base" : "text-lg"
        }`}
      >
        FixNear
      </span>
    </Link>
  );
}
