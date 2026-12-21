"use client";

import { Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ORDER_TIMELINE_STEPS } from "@/lib/constants";
import type { OrderStatus } from "@/lib/types";
import { use3DCapability } from "@/lib/use3DCapability";

const GarmentBagStage3D = dynamic(
  () => import("./GarmentBagStage3D").then((m) => m.GarmentBagStage3D),
  { ssr: false }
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
  const pct =
    isCancelled
      ? 0
      : Math.round((clamped / (ORDER_TIMELINE_STEPS.length - 1)) * 84) + 8;

  return (
    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden px-4 sm:h-52">
      <svg
        viewBox="0 0 600 180"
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

        {/* Stylized Garment Bag positioned at current step */}
        <g transform={`translate(${(pct / 100) * 520 + 20}, 42)`}>
          <path
            d="M0 0 C0 -10 12 -10 12 0 L6 12"
            fill="none"
            stroke="#F5B731"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M-24 28 L0 12 L24 28 L24 106 L-24 106 Z"
            fill={isCancelled ? "#7A1D3D" : "#0B2E3B"}
            stroke="#F5B731"
            strokeWidth="2.5"
          />
          <rect x="-24" y="88" width="48" height="12" fill="#C91F69" />
          <line x1="0" y1="16" x2="0" y2="104" stroke="#F5B731" strokeWidth="2" />
          <rect x="6" y="42" width="12" height="10" rx="2" fill="#FBF7EE" />
          {isDelivered && (
            <g>
              <circle cx="-36" cy="24" r="4" fill="#F5B731" />
              <circle cx="38" cy="20" r="3.5" fill="#E63983" />
              <circle cx="32" cy="48" r="3" fill="#FBF7EE" />
              <circle cx="-32" cy="52" r="3" fill="#E63983" />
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
      className="overflow-hidden rounded-3xl border border-marigold-400/35 bg-gradient-to-b from-peacock-900 via-peacock-800 to-peacock-900 text-ivory-50 shadow-xl shadow-peacock-950/15"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-marigold-300">
          <Sparkles className="h-3.5 w-3.5" />
          Wardrobe Parcel Progress
        </span>
        <span className="font-mono-num text-[11px] text-ivory-200/80">
          {isCancelled
            ? "Order Cancelled"
            : isDelivered
              ? "Showtime! Delivered"
              : `Stage ${Math.max(1, stepIndex + 1)} of ${ORDER_TIMELINE_STEPS.length}`}
        </span>
      </div>

      <div className="relative h-48 w-full sm:h-56">
        {capability.ready && capability.canUse3D ? (
          <GarmentBagStage3D
            stepIndex={stepIndex}
            isDelivered={isDelivered}
            isCancelled={isCancelled}
            inView={inView}
          />
        ) : (
          <StaticGarmentBagFallback
            stepIndex={stepIndex}
            isDelivered={isDelivered}
            isCancelled={isCancelled}
          />
        )}

        {isDelivered && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-marigold-400/50 bg-peacock-950/85 px-3.5 py-1 text-[11px] font-semibold text-marigold-300 backdrop-blur-xs">
            ✨ Costumes delivered — break a leg on show night!
          </div>
        )}
      </div>

      {/* Milestone Labels Row */}
      <div className="grid grid-cols-6 border-t border-white/10 bg-peacock-950/40 px-2 py-2.5 text-center text-[10px]">
        {ORDER_TIMELINE_STEPS.map((s, idx) => {
          const active = !isCancelled && idx === stepIndex;
          const done = !isCancelled && idx < stepIndex;
          return (
            <span
              key={s.status}
              className={`truncate px-1 ${
                active
                  ? "font-bold text-marigold-400"
                  : done
                    ? "font-medium text-ivory-100"
                    : "text-ivory-300/45"
              }`}
            >
              {s.shortLabel}
            </span>
          );
        })}
      </div>
    </section>
  );
}
