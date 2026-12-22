"use client";

import { RefreshCw, Sparkles, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-peacock-900 px-4 py-12 text-center">
      <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-marigold-500/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-marigold-400/35 bg-ivory-50 p-8 shadow-2xl">
        <div className="gold-trim-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-peacock-900 text-marigold-400 shadow-md">
          <WifiOff className="h-6 w-6" />
        </div>

        <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rani-600">
          <Sparkles className="h-3.5 w-3.5" />
          Om Sai Fancy Dress
        </p>

        <h1 className="mt-2 font-display text-2xl font-semibold text-peacock-900">
          You&apos;re Currently Offline
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Live costume availability, rental bookings, and order tracking require
          an internet connection so stock counts stay accurate in real time.
        </p>

        <a
          href=""
          onClick={(e) => {
            e.preventDefault();
            window.location.reload();
          }}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-peacock-900 px-5 py-2.5 text-sm font-semibold text-ivory-50 transition hover:bg-peacock-800"
        >
          <RefreshCw className="h-4 w-4 text-marigold-400" />
          Retry Connection
        </a>
      </div>
    </div>
  );
}
