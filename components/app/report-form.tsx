"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, ImagePlus, MapPin, Send } from "lucide-react";

const CATEGORIES = ["Roads", "Garbage", "Water", "Streetlights"];

export function ReportForm() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [title, setTitle] = useState("");

  function handlePhotos(files: FileList | null) {
    if (!files?.length) return;
    const next = Array.from(files).slice(0, 4).map((file) => URL.createObjectURL(file));
    setPhotos((current) => [...current, ...next].slice(0, 4));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    photos.forEach((url) => URL.revokeObjectURL(url));
    setPhotos([]);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-6 text-center shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-8">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#059669] text-white">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
          Report sent for verification
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">
          {title ? `“${title}” ` : "Your report "}
          is now visible to neighbours for confirmation. We will notify you when its status changes.
        </p>
        <button
          type="button"
          onClick={() => {
            setTitle("");
            setSubmitted(false);
          }}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-white"
        >
          Report another issue
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-6"
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Issue title
        <input
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          placeholder="e.g. Pothole outside the school gate"
          className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Category
        <select
          name="category"
          defaultValue="Roads"
          className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-emerald-500/25 transition focus:border-emerald-500 focus:ring-4"
        >
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Description
        <textarea
          name="description"
          rows={4}
          required
          placeholder="What is the issue, and how long has it been there?"
          className="w-full resize-none rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm leading-6 text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
        />
      </label>

      <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
        <span>Photos</span>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40">
          <ImagePlus className="h-5 w-5 text-[#059669]" />
          <span>Tap to add up to 4 photos</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(event) => handlePhotos(event.target.files)}
          />
        </label>

        {photos.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {photos.map((url, index) => (
              <div
                key={url}
                role="img"
                aria-label={`Selected photo ${index + 1}`}
                className="aspect-square rounded-2xl border border-slate-200 bg-cover bg-center"
                style={{ backgroundImage: `url("${url}")` }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-xs leading-5 text-slate-600">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
        <span>
          Your detected city is attached automatically. You can change it from the dashboard
          location pill.
        </span>
      </div>

      <button
        type="submit"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1E293B] px-6 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
      >
        <Send className="h-4 w-4" />
        Submit report
      </button>
    </form>
  );
}
