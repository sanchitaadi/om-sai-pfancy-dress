"use client";

import { useEffect, useRef } from "react";

/**
 * Fires once after the page hydrates and is genuinely visible in a real browser,
 * preventing link-preview crawlers (WhatsApp, Slack, Telegram, etc.) and SSR
 * fetches from inflating tracking view counts.
 */
export function TrackingVisitBeacon({ token }: { token: string }) {
  const sentRef = useRef(false);

  useEffect(() => {
    if (sentRef.current) return;
    if (typeof window === "undefined") return;

    const sessionKey = `osfd_visited_${token.slice(0, 16)}`;
    try {
      if (window.sessionStorage.getItem(sessionKey) === "1") {
        sentRef.current = true;
        return;
      }
    } catch {
      // sessionStorage unavailable in restricted contexts
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    const dispatchBeacon = () => {
      if (sentRef.current) return;
      if (document.visibilityState !== "visible") return;
      sentRef.current = true;

      try {
        window.sessionStorage.setItem(sessionKey, "1");
      } catch {
        // ignore
      }

      fetch(`/api/track/${encodeURIComponent(token)}/visit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-osfd-beacon": "1",
        },
        body: JSON.stringify({
          viewportWidth: window.innerWidth,
        }),
        keepalive: true,
      }).catch(() => {
        // Non-blocking telemetry
      });
    };

    const schedule = () => {
      if (document.visibilityState === "visible") {
        timer = setTimeout(dispatchBeacon, 650);
      }
    };

    schedule();
    document.addEventListener("visibilitychange", schedule);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [token]);

  return null;
}
