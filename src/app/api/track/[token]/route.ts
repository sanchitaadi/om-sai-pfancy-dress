import { NextResponse } from "next/server";
import { repo } from "@/lib/repository";
import {
  extractClientIp,
  hashIp,
  isValidTrackingTokenFormat,
} from "@/lib/security";

const SECURITY_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ipHash = hashIp(extractClientIp(request.headers));

  // Rate limit: 30 lookups per minute per IP
  const limit = await repo.checkRateLimit(`track_get:${ipHash}`, 30, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many tracking requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          ...SECURITY_HEADERS,
          "Retry-After": String(limit.retry_after),
        },
      }
    );
  }

  if (!isValidTrackingTokenFormat(token)) {
    return NextResponse.json(
      { state: "not_found" },
      { status: 404, headers: SECURITY_HEADERS }
    );
  }

  const rawPayload = await repo.getPublicTrackingByToken(token);
  const {
    total_rent: _r,
    deposit_required: _d,
    balance_due: _b,
    refundable_deposit: _ref,
    ...payload
  } = rawPayload;
  void _r;
  void _d;
  void _b;
  void _ref;
  const status =
    payload.state === "ok"
      ? 200
      : payload.state === "expired" || payload.state === "revoked"
        ? 410
        : 404;

  return NextResponse.json(payload, { status, headers: SECURITY_HEADERS });
}
