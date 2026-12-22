import { Sparkles } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-peacock-900 px-4 text-center text-ivory-50">
      <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-marigold-500/15 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-marigold-400/50 bg-peacock-950/80 shadow-xl">
          <Sparkles className="h-7 w-7 animate-pulse text-marigold-400" />
          <span className="absolute -inset-1.5 animate-ping rounded-3xl border border-marigold-400/25 [animation-duration:1.8s]" />
        </div>
        <p className="mt-5 font-display text-2xl font-semibold tracking-tight text-ivory-50">
          Om Sai Fancy Dress
        </p>
        <p className="mt-1.5 text-xs uppercase tracking-[0.24em] text-marigold-300/90">
          Preparing the Wardrobe...
        </p>
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-marigold-400 via-rani-500 to-marigold-300" />
        </div>
      </div>
    </div>
  );
}
