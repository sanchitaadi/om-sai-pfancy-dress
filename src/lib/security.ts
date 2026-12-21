import crypto from "crypto";
import type { DeviceKind } from "./types";

const IP_SALT =
  process.env.TRACKING_IP_SALT || "om-sai-fancy-dress-dev-salt-change-in-prod";

export function generateTrackingToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function hashIp(ip: string): string {
  return crypto
    .createHmac("sha256", IP_SALT)
    .update(ip || "unknown")
    .digest("hex")
    .slice(0, 32);
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|discordbot|linkedinbot|pinterest|preview|unfurl|curl|wget|python-requests|httpclient|axios|got\/|node-fetch|postman|insomnia|lighthouse|pagespeed|gtmetrix|bingpreview|google-inspectiontool|mediapartners/i;

export function isBotOrPreviewRequest(headers: Headers): {
  isBot: boolean;
  reason?: string;
} {
  const ua = headers.get("user-agent") || "";
  if (!ua || ua.length < 12) {
    return { isBot: true, reason: "empty_or_short_ua" };
  }
  if (BOT_UA_PATTERN.test(ua)) {
    return { isBot: true, reason: "bot_user_agent" };
  }
  // Link preview fetchers / scrapers never attach our JS client beacon header
  const beaconHeader = headers.get("x-osfd-beacon");
  if (beaconHeader !== "1") {
    return { isBot: true, reason: "missing_client_beacon_header" };
  }
  const purpose = (
    headers.get("purpose") ||
    headers.get("sec-purpose") ||
    headers.get("x-moz") ||
    ""
  ).toLowerCase();
  if (purpose.includes("prefetch") || purpose.includes("preview")) {
    return { isBot: true, reason: "prefetch_or_preview" };
  }
  return { isBot: false };
}

export function parseDeviceAndBrowser(
  userAgent: string | null,
  viewportWidth?: number
): { deviceType: DeviceKind; browserFamily: string } {
  const ua = userAgent || "";
  let deviceType: DeviceKind = "unknown";

  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    deviceType = "tablet";
  } else if (
    /mobile|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini/i.test(
      ua
    )
  ) {
    deviceType = "mobile";
  } else if (ua.length > 0) {
    deviceType = "desktop";
  }

  if (typeof viewportWidth === "number" && viewportWidth > 0) {
    if (viewportWidth < 640) deviceType = "mobile";
    else if (viewportWidth < 1024 && deviceType === "desktop") deviceType = "tablet";
  }

  let browserFamily = "Other";
  if (/edg\//i.test(ua)) browserFamily = "Edge";
  else if (/opr\/|opera/i.test(ua)) browserFamily = "Opera";
  else if (/chrome|crios/i.test(ua)) browserFamily = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browserFamily = "Firefox";
  else if (/safari/i.test(ua)) browserFamily = "Safari";

  return { deviceType, browserFamily };
}

export function normalizeIndianPhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppShareUrl(
  customerPhone: string,
  orderNumber: string,
  trackingUrl: string,
  pickupDateDisplay: string
): string {
  const phone = normalizeIndianPhoneForWhatsApp(customerPhone);
  const message = [
    `Namaste from Om Sai Fancy Dress!`,
    ``,
    `Your costume rental order *${orderNumber}* (Pickup: ${pickupDateDisplay}) is ready to track online:`,
    trackingUrl,
    ``,
    `Open the link anytime to see packing status, items, dates, and balance details.`,
  ].join("\n");

  const base = phone.length >= 10 ? `https://wa.me/${phone}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function isValidTrackingTokenFormat(token: string): boolean {
  // 256-bit base64url tokens are 43 chars; accept 24-128 URL-safe chars only (blocks sequential IDs like "1001" or "OSFD-2026-1001")
  return /^[A-Za-z0-9_-]{24,128}$/.test(token);
}
