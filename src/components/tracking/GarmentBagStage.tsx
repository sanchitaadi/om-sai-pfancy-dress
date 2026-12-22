"use client";

import { Check, PartyPopper, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ORDER_TIMELINE_STEPS } from "@/lib/constants";
import type { OrderStatus } from "@/lib/types";
import { use3DCapability } from "@/lib/use3DCapability";

const GarmentBagStage3D = dynamic(
  () => import("./GarmentBagStage3D").then((m) => m.GarmentBagStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6">
        <div className="h-1.5 w-3/4 animate-pulse rounded-full bg-gradient-to-r from-marigold-600 via-marigold-300 to-marigold-600 opacity-70" />
        <span className="text-[11px] font-medium text-marigold-300/80">
          Preparing 3D garment carrier...
        </span>
      </div>
    ),
  }
);

function StaticGarmentBagFallback({
  stepIndex,
  isDelivered,
  isCancelled,
}: {
  stepIndex: number;
  isDelivered: boolean;
  isCancelled: boolean;
}) {
  const clamped = Math.max(0, Math.min(ORDER_TIMELINE_STEPS.length - 1, stepIndex));
  const pct = isCancelled
    ? 0
    : Math.round((clamped / (ORDER_TIMELINE_STEPS.length - 1)) * 84) + 8;

  return (
    <div className="relative flex h-48 w-full items-center justify-center overflow-hidden px-4 sm:h-56">
      <svg
        viewBox="0 0 600 185"
        className="h-full w-full max-w-2xl"
        aria-label="Order garment bag timeline illustration"
      >
        <line
          x1="36"
          y1="42"
          x2="564"
          y2="42"
          stroke="#E89B1C"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {ORDER_TIMELINE_STEPS.map((s, idx) => {
          const cx = 48 + idx * 100.8;
          const reached = !isCancelled && idx <= clamped;
          const active = !isCancelled && idx === clamped;
          return (
            <circle
              key={s.status}
              cx={cx}
              cy="42"
              r={active ? 10 : 7}
              fill={active ? "#F5B731" : reached ? "#C91F69" : "#114B5F"}
              stroke="#FBF7EE"
              strokeWidth="2"
            />
          );
        })}

        <g transform={`translate(${(pct / 100) * 520 + 20}, 42)`}>
          <path
            d="M0 0 C0 -10 12 -10 12 0 L6 12"
            fill="none"
            stroke="#F5B731"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M-26 30 L0 12 L26 30 L26 112 L-26 112 Z"
            fill={isCancelled ? "#7A1D3D" : "#0B2E3B"}
            stroke="#F8CE6B"
            strokeWidth="2.5"
          />
          <rect x="-26" y="90" width="52" height="14" fill="#C91F69" />
          <line x1="0" y1="16" x2="0" y2="110" stroke="#F8CE6B" strokeWidth="2" />
          <rect x="7" y="44" width="14" height="11" rx="2" fill="#FBF7EE" />
          {isDelivered && (
            <g>
              <circle cx="-38" cy="24" r="4.5" fill="#F5B731" />
              <circle cx="40" cy="20" r="4" fill="#E63983" />
              <circle cx="34" cy="52" r="3.5" fill="#FBF7EE" />
              <circle cx="-34" cy="54" r="3.5" fill="#E63983" />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}

export function GarmentBagStage({ status }: { status: OrderStatus }) {
  const capability = use3DCapability();
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => setInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const stepIndex = ORDER_TIMELINE_STEPS.findIndex((s) => s.status === status);
  const isDelivered = status === "delivered";
  const isCancelled = status === "cancelled";

  return (
    <section
      ref={containerRef}
      className="overflow-hidden rounded-3xl border border-marigold-400/40 bg-gradient-to-b from-[#04141A] via-[#082530] to-[#041319] text-ivory-50 shadow-[0_24px_70px_-20px_rgba(4,20,26,0.55)]"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-marigold-300">
          <Sparkles className="h-3.5 w-3.5 text-marigold-400" />
          Wardrobe Parcel Progress
        </span>
        <div className="flex items-center gap-2">
          {isDelivered && capability.canUse3D && (
            <button
              type="button"
              onClick={() => setBurstKey((k) => k + 1)}
              className="inline-flex items-center gap-1 rounded-full border border-marigold-400/40 bg-marigold-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-marigold-200 transition hover:bg-marigold-500/25"
            >
              <PartyPopper className="h-3 w-3" />
              Celebrate
            </button>
          )}
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-ivory-100">
            {isCancelled
              ? "Cancelled"
              : `Stage ${Math.max(1, stepIndex + 1)} / ${ORDER_TIMELINE_STEPS.length}`}
          </span>
        </div>
      </div>

      <div className="relative h-52 w-full sm:h-60">
        {/* Subtle Theatre Glow Aura */}
        <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-80 -translate-x-1/2 rounded-full bg-marigold-500/12 blur-3xl" />

        {capability.ready && capability.canUse3D ? (
          <GarmentBagStage3D
            stepIndex={stepIndex}
            isDelivered={isDelivered}
            isCancelled={isCancelled}
            inView={inView}
            burstKey={burstKey}
          />
        ) : (
          <StaticGarmentBagFallback
            stepIndex={stepIndex}
            isDelivered={isDelivered}
            isCancelled={isCancelled}
          />
        )}

        {isDelivered && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-marigold-400/60 bg-peacock-950/90 px-4 py-1.5 text-[11px] font-semibold text-marigold-200 shadow-lg backdrop-blur-md">
            ✨ Costumes delivered — break a leg on show night!
          </div>
        )}
      </div>

      {/* Milestone Progress Strip */}
      <div className="grid grid-cols-6 border-t border-white/10 bg-peacock-950/60 px-2 py-3 text-center">
        {ORDER_TIMELINE_STEPS.map((s, idx) => {
          const active = !isCancelled && idx === stepIndex;
          const done = !isCancelled && idx < stepIndex;
          return (
            <div key={s.status} className="flex flex-col items-center gap-1 px-0.5">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold transition ${
                  active
                    ? "bg-marigold-400 text-peacock-950 ring-4 ring-marigold-400/25"
                    : done
                      ? "bg-rani-600 text-white"
                      : "bg-white/10 text-ivory-300/40"
                }`}
              >
                {done || active ? <Check className="h-2.5 w-2.5" /> : idx + 1}
              </span>
              <span
                className={`w-full truncate text-[10px] leading-tight ${
                  active
                    ? "font-bold text-marigold-300"
                    : done
                      ? "font-medium text-ivory-100"
                      : "text-ivory-300/45"
                }`}
              >
                {s.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
