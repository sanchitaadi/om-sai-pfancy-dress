import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/auth";
import { repo } from "@/lib/repository";
import {
  extractClientIp,
  hashIp,
  isBotOrPreviewRequest,
  isValidTrackingTokenFormat,
  parseDeviceAndBrowser,
} from "@/lib/security";

const SECURITY_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "private, no-store, max-age=0",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ipHash = hashIp(extractClientIp(request.headers));

  // Rate limit: 12 visit logs per minute per IP
  const ipLimit = await repo.checkRateLimit(`track_visit_ip:${ipHash}`, 12, 60);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { counted: false, reason: "rate_limited" },
      {
        status: 429,
        headers: {
          ...SECURITY_HEADERS,
          "Retry-After": String(ipLimit.retry_after),
        },
      }
    );
  }

  if (!isValidTrackingTokenFormat(token)) {
    return NextResponse.json(
      { counted: false, reason: "invalid_token" },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // 1. Exclude bots, crawlers, and WhatsApp/Social link preview unfurlers
  const botCheck = isBotOrPreviewRequest(request.headers);
  if (botCheck.isBot) {
    return NextResponse.json(
      { counted: false, reason: botCheck.reason || "bot_excluded" },
      { status: 200, headers: SECURITY_HEADERS }
    );
  }

  // 2. Never count logged-in staff or owner visits!
  const staffUser = await getCurrentUserProfile();
  if (staffUser) {
    return NextResponse.json(
      { counted: false, reason: "staff_excluded" },
      { status: 200, headers: SECURITY_HEADERS }
    );
  }

  // 3. Per-IP + token short cooldown (prevents rapid refresh inflation)
  const dedupeLimit = await repo.checkRateLimit(
    `track_visit_tok:${ipHash}:${token.slice(0, 12)}`,
    3,
    30
  );
  if (!dedupeLimit.allowed) {
    return NextResponse.json(
      { counted: false, reason: "cooldown" },
      {
        status: 429,
        headers: {
          ...SECURITY_HEADERS,
          "Retry-After": String(dedupeLimit.retry_after),
        },
      }
    );
  }

  let viewportWidth: number | undefined;
  try {
    const body = (await request.json()) as { viewportWidth?: unknown };
    if (typeof body?.viewportWidth === "number") {
      viewportWidth = body.viewportWidth;
    }
  } catch {
    // optional body
  }

  const { deviceType, browserFamily } = parseDeviceAndBrowser(
    request.headers.get("user-agent"),
    viewportWidth
  );

  try {
    const result = await repo.logTrackingVisit({
      raw_token: token,
      device_type: deviceType,
      browser_family: browserFamily,
      ip_hash: ipHash,
    });
    return NextResponse.json(result, { status: 200, headers: SECURITY_HEADERS });
  } catch {
    return NextResponse.json(
      { counted: false, reason: "error" },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
