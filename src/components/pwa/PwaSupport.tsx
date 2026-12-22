"use client";

import { Download, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const listeners = new Set<() => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let isIosDevice = false;

function notifyAll() {
  listeners.forEach((fn) => fn());
}

/**
 * Mounted once in root layout. Registers /sw.js and captures `beforeinstallprompt`.
 */
export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    installed = standalone;
    isIosDevice = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    notifyAll();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Non-blocking if SW registration is disallowed in restricted webviews
        });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      notifyAll();
    };

    const onInstalled = () => {
      installed = true;
      deferredPrompt = null;
      notifyAll();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}

/**
 * Reusable Install App button (works on Android Chrome, Desktop Chrome/Edge,
 * and shows a 2-step Share -> Add to Home Screen guide on iPhone/iPad Safari).
 */
export function PwaInstallButton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "navbar";
}) {
  const [, forceTick] = useState(0);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    const cb = () => forceTick((n) => n + 1);
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }, []);

  if (installed) return null;
  if (!deferredPrompt && !isIosDevice) return null;

  async function handleClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        deferredPrompt = null;
        installed = true;
        notifyAll();
      }
      return;
    }
    if (isIosDevice) {
      setIosGuideOpen(true);
    }
  }

  return (
    <>
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={handleClick}
          className="mb-2 flex w-full items-center justify-between rounded-lg border border-marigold-400/35 bg-marigold-500/15 px-3 py-2 text-xs font-semibold text-marigold-200 transition hover:bg-marigold-500/25"
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone className="h-3.5 w-3.5 text-marigold-400" />
            Install App
          </span>
          <Download className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 rounded-xl border border-marigold-400/40 bg-marigold-500/15 px-3 py-2 text-xs font-semibold text-marigold-200 transition hover:bg-marigold-500/25"
        >
          <Download className="h-3.5 w-3.5 text-marigold-300" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-marigold-400/35 bg-ivory-50 p-6 text-left text-peacock-950 shadow-2xl">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-semibold text-peacock-900">
                Install on iPhone / iPad
              </p>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-ivory-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-peacock-900 text-xs font-bold text-marigold-300">
                  1
                </span>
                <span>
                  Tap the{" "}
                  <strong className="inline-flex items-center gap-1 text-peacock-900">
                    Share <Share className="h-3.5 w-3.5" />
                  </strong>{" "}
                  button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-peacock-900 text-xs font-bold text-marigold-300">
                  2
                </span>
                <span>
                  Scroll down and tap{" "}
                  <strong className="text-peacock-900">
                    Add to Home Screen
                  </strong>
                  , then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="mt-5 w-full rounded-xl bg-peacock-900 py-2.5 text-xs font-semibold text-ivory-50"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
