import { Sparkles } from "lucide-react";

export default function TrackingLoading() {
  return (
    <div className="min-h-screen bg-ivory-100 pb-16">
      <header className="relative overflow-hidden bg-peacock-900 pb-20 pt-8 text-ivory-50">
        <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-3xl px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marigold-500/20 ring-1 ring-marigold-400/50">
                <Sparkles className="h-4 w-4 animate-pulse text-marigold-400" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold leading-none">
                  Om Sai Fancy Dress
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-marigold-300">
                  Opening Live Tracker...
                </p>
              </div>
            </div>
            <div className="h-7 w-24 animate-pulse rounded-full bg-white/15" />
          </div>
          <div className="mt-7 space-y-2.5">
            <div className="h-3 w-24 animate-pulse rounded bg-white/15" />
            <div className="h-9 w-56 animate-pulse rounded-xl bg-white/20" />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto -mt-12 max-w-3xl space-y-5 px-4">
        <div className="overflow-hidden rounded-3xl border border-marigold-400/30 bg-peacock-950 p-6 shadow-xl">
          <div className="flex h-48 flex-col items-center justify-center gap-3 text-center">
            <div className="h-1.5 w-4/5 rounded-full bg-gradient-to-r from-marigold-600 via-marigold-300 to-marigold-600 opacity-75" />
            <p className="text-xs font-medium tracking-wide text-marigold-300/90">
              Loading your costume parcel progress...
            </p>
          </div>
        </div>
        <div className="h-32 animate-pulse rounded-3xl border border-ivory-300 bg-white" />
        <div className="h-64 animate-pulse rounded-3xl border border-ivory-300 bg-white" />
      </main>
    </div>
  );
}
