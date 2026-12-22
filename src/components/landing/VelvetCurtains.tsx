"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

export function VelvetCurtains({
  reducedMotion,
  replayKey,
}: {
  reducedMotion: boolean;
  replayKey: number;
}) {
  const [visible, setVisible] = useState(false);
  const [parted, setParted] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(false);
      setParted(true);
      return;
    }

    const storageKey = "osfd_curtains_opened_v2";
    const alreadyOpened =
      replayKey === 0 &&
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(storageKey) === "1";

    if (alreadyOpened) {
      setVisible(false);
      setParted(true);
      return;
    }

    setVisible(true);
    setParted(false);

    const openTimer = setTimeout(() => {
      setParted(true);
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // ignore
      }
    }, 520);

    const doneTimer = setTimeout(() => {
      setVisible(false);
    }, 2050);

    return () => {
      clearTimeout(openTimer);
      clearTimeout(doneTimer);
    };
  }, [reducedMotion, replayKey]);

  return (
    <AnimatePresence>
      {visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          {/* Warm Golden Footlight Glow Emerging Through the Center Seam */}
          <motion.div
            initial={{ opacity: 0, scaleY: 0.6 }}
            animate={{
              opacity: parted ? [0.95, 0.5, 0] : [0.2, 0.85],
              scaleY: parted ? 1.35 : 1,
            }}
            transition={{ duration: 1.15, ease: "easeOut" }}
            className="absolute inset-y-0 left-1/2 z-10 w-44 -translate-x-1/2 bg-gradient-to-b from-marigold-400/50 via-marigold-500/35 to-rani-500/30 blur-3xl"
          />

          {/* Top Proscenium Scalloped Velvet Pelmet + Brass Fringe */}
          <motion.div
            initial={{ y: 0, opacity: 1 }}
            animate={{ y: parted ? -76 : 0, opacity: parted ? 0 : 1 }}
            transition={{ duration: 0.75, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-0 z-30"
          >
            <div className="h-3 bg-gradient-to-b from-marigold-300 via-marigold-500 to-marigold-600 shadow-lg" />
            <svg
              viewBox="0 0 1200 72"
              preserveAspectRatio="none"
              className="h-12 w-full drop-shadow-2xl sm:h-16"
            >
              <defs>
                <linearGradient id="pelmetVelvet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#04141A" />
                  <stop offset="65%" stopColor="#5C0D30" />
                  <stop offset="100%" stopColor="#8A1247" />
                </linearGradient>
              </defs>
              <path
                d="M0 0 H1200 V36 Q1100 68 1000 36 Q900 68 800 36 Q700 68 600 36 Q500 68 400 36 Q300 68 200 36 Q100 68 0 36 Z"
                fill="url(#pelmetVelvet)"
              />
              <path
                d="M0 36 Q100 68 200 36 Q300 68 400 36 Q500 68 600 36 Q700 68 800 36 Q900 68 1000 36 Q1100 68 1200 36"
                fill="none"
                stroke="#F5B731"
                strokeWidth="4.5"
              />
            </svg>
          </motion.div>

          {/* Left Sweeping Velvet Curtain (gathers & pulls smoothly into left wing) */}
          <motion.div
            initial={{ x: "0%", scaleX: 1, skewX: 0 }}
            animate={
              parted
                ? { x: "-104%", scaleX: 0.72, skewX: -4 }
                : { x: "0%", scaleX: 1, skewX: 0 }
            }
            transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "left top" }}
            className="velvet-pleats absolute inset-y-0 left-0 z-20 w-[51%] bg-gradient-to-r from-[#041218] via-[#0A2C38] to-[#5E0E32] shadow-[16px_0_50px_rgba(0,0,0,0.75)]"
          >
            {/* Deep Silk Highlight Folds */}
            <div
              className="absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(245,183,49,0.06) 0px, transparent 22px, rgba(0,0,0,0.45) 48px, rgba(201,31,105,0.09) 70px)",
              }}
            />
            {/* Ornate Gold Brocade Inner Hem */}
            <div className="absolute inset-y-0 right-0 w-3.5 bg-gradient-to-b from-marigold-300 via-marigold-500 to-marigold-600 shadow-lg" />
            <div className="absolute inset-y-0 right-5 w-1 bg-marigold-400/55" />
            <div className="absolute inset-y-0 right-8 w-px bg-rani-500/40" />
            {/* Golden Tie-Back Tassel Cord Accent */}
            <div className="absolute right-3 top-[58%] h-2.5 w-24 rounded-full bg-gradient-to-l from-marigold-300 via-marigold-500 to-transparent opacity-80" />
          </motion.div>

          {/* Right Sweeping Velvet Curtain */}
          <motion.div
            initial={{ x: "0%", scaleX: 1, skewX: 0 }}
            animate={
              parted
                ? { x: "104%", scaleX: 0.72, skewX: 4 }
                : { x: "0%", scaleX: 1, skewX: 0 }
            }
            transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "right top" }}
            className="velvet-pleats absolute inset-y-0 right-0 z-20 w-[51%] bg-gradient-to-l from-[#041218] via-[#0A2C38] to-[#5E0E32] shadow-[-16px_0_50px_rgba(0,0,0,0.75)]"
          >
            <div
              className="absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(245,183,49,0.06) 0px, transparent 22px, rgba(0,0,0,0.45) 48px, rgba(201,31,105,0.09) 70px)",
              }}
            />
            <div className="absolute inset-y-0 left-0 w-3.5 bg-gradient-to-b from-marigold-300 via-marigold-500 to-marigold-600 shadow-lg" />
            <div className="absolute inset-y-0 left-5 w-1 bg-marigold-400/55" />
            <div className="absolute inset-y-0 left-8 w-px bg-rani-500/40" />
            <div className="absolute left-3 top-[58%] h-2.5 w-24 rounded-full bg-gradient-to-r from-marigold-300 via-marigold-500 to-transparent opacity-80" />
          </motion.div>

          {/* Center Gilded Show-Night Medallion Crest */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={
              parted
                ? { opacity: 0, scale: 1.08, y: -18 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={{ duration: parted ? 0.55 : 0.4, ease: "easeOut" }}
            className="absolute inset-0 z-30 flex items-center justify-center px-4"
          >
            <div className="relative overflow-hidden rounded-3xl border border-marigold-400/70 bg-peacock-950/92 px-8 py-5 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-md">
              <div className="gold-trim-line absolute inset-x-0 top-0 h-[2px]" />
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-marigold-500/20 ring-1 ring-marigold-400/60">
                <Sparkles className="h-5 w-5 text-marigold-300" />
              </div>
              <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-[0.28em] text-marigold-400">
                Show-Night Wardrobe
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-ivory-50">
                Om Sai Fancy Dress
              </p>
              <div className="gold-trim-line absolute inset-x-0 bottom-0 h-[2px]" />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
