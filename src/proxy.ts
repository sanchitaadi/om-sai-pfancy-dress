import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEV_SESSION_COOKIE,
  localDb,
  verifyDevSessionToken,
} from "./lib/local-store";
import {
  getSupabasePublishableKey,
  isLocalPreviewMode,
  isSupabaseConfigured,
} from "./lib/supabase/config";

const OWNER_ONLY_PREFIXES = [
  "/admin/users",
  "/admin/reports",
  "/api/admin/users",
  "/api/admin/reports",
  "/api/admin/settings",
];

function isOwnerOnlyPath(pathname: string): boolean {
  return OWNER_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtectedPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isProtectedApi = pathname.startsWith("/api/admin/");
  const isLoginPage = pathname === "/login";

  if (!isProtectedPage && !isProtectedApi && !isLoginPage) {
    return NextResponse.next();
  }

  // 1. Production Supabase Auth flow
  if (isSupabaseConfigured()) {
    let response = NextResponse.next({ request });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      getSupabasePublishableKey(),
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }
      if (isProtectedPage) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
      return response;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    if (!profile || !profile.is_active) {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: "Account is inactive." },
          { status: 403 }
        );
      }
      if (isProtectedPage) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("error", "inactive");
        return NextResponse.redirect(loginUrl);
      }
      return response;
    }

    if (isLoginPage) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    if (isOwnerOnlyPath(pathname) && profile.role !== "owner") {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: "Owner permission required." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/admin?forbidden=owner", request.url));
    }

    return response;
  }

  // 2. Local Development Preview Auth flow (never enabled in production without explicit opt-in)
  if (isLocalPreviewMode()) {
    const cookieVal = request.cookies.get(DEV_SESSION_COOKIE)?.value;
    const userId = verifyDevSessionToken(cookieVal);
    const profile = userId ? localDb.getUserById(userId) : null;

    if (!profile) {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }
      if (isProtectedPage) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.next();
    }

    if (isLoginPage) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    if (isOwnerOnlyPath(pathname) && profile.role !== "owner") {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: "Owner permission required." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/admin?forbidden=owner", request.url));
    }

    return NextResponse.next();
  }

  // Misconfigured production environment: fail closed!
  if (isProtectedApi) {
    return NextResponse.json(
      { error: "Server authentication is not configured." },
      { status: 503 }
    );
  }
  if (isProtectedPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/login"],
};
