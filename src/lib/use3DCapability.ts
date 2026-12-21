"use client";

import { useEffect, useState } from "react";

export interface Capability3D {
  ready: boolean;
  canUse3D: boolean;
  reducedMotion: boolean;
  reason?: string;
}

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function use3DCapability(): Capability3D {
  const [state, setState] = useState<Capability3D>({
    ready: false,
    canUse3D: false,
    reducedMotion: false,
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const evaluate = () => {
      const reducedMotion = mq.matches;
      if (reducedMotion) {
        setState({
          ready: true,
          canUse3D: false,
          reducedMotion: true,
          reason: "reduced_motion",
        });
        return;
      }

      const nav = navigator as Navigator & {
        deviceMemory?: number;
        connection?: { saveData?: boolean };
      };
      const cores = nav.hardwareConcurrency || 4;
      const mem = nav.deviceMemory;
      const saveData = Boolean(nav.connection?.saveData);
      const isNarrowPhone = window.innerWidth < 480;

      if (
        saveData ||
        cores <= 2 ||
        (typeof mem === "number" && mem <= 2) ||
        (isNarrowPhone && cores < 4)
      ) {
        setState({
          ready: true,
          canUse3D: false,
          reducedMotion: false,
          reason: "low_power_device",
        });
        return;
      }

      if (!detectWebGL()) {
        setState({
          ready: true,
          canUse3D: false,
          reducedMotion: false,
          reason: "no_webgl",
        });
        return;
      }

      setState({
        ready: true,
        canUse3D: true,
        reducedMotion: false,
      });
    };

    evaluate();
    mq.addEventListener("change", evaluate);
    return () => mq.removeEventListener("change", evaluate);
  }, []);

  return state;
}
