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

    const storageKey = "osfd_curtains_opened_v1";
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
    }, 180);

    const doneTimer = setTimeout(() => {
      setVisible(false);
    }, 1550);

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
          {/* Top Valance Rod */}
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: parted ? 0 : 1 }}
            transition={{ duration: 0.45, delay: 0.85 }}
            className="absolute inset-x-0 top-0 z-20 h-4 bg-gradient-to-b from-marigold-400 via-marigold-600 to-peacock-950 shadow-lg"
          />

          {/* Left Velvet Curtain */}
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: parted ? "-102%" : "0%" }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="velvet-pleats absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-peacock-950 via-peacock-900 to-rani-700/85 shadow-2xl"
          >
            <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-b from-marigold-400 via-marigold-500 to-marigold-600 opacity-90" />
            <div className="absolute inset-y-0 right-4 w-px bg-marigold-400/40" />
          </motion.div>

          {/* Right Velvet Curtain */}
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: parted ? "102%" : "0%" }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="velvet-pleats absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-peacock-950 via-peacock-900 to-rani-700/85 shadow-2xl"
          >
            <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-b from-marigold-400 via-marigold-500 to-marigold-600 opacity-90" />
            <div className="absolute inset-y-0 left-4 w-px bg-marigold-400/40" />
          </motion.div>

          {/* Center Emblem Fade */}
          <motion.div
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: parted ? 0 : 1, scale: parted ? 1.08 : 1 }}
            transition={{ duration: 0.55 }}
            className="absolute inset-0 z-10 flex items-center justify-center"
          >
            <div className="flex items-center gap-2.5 rounded-full border border-marigold-400/60 bg-peacock-950/90 px-5 py-2.5 text-marigold-300 shadow-2xl">
              <Sparkles className="h-4 w-4 text-marigold-400" />
              <span className="font-display text-sm tracking-wide">
                Om Sai Fancy Dress
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
