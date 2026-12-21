export function getSupabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    ""
  );
}

export function getSupabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ""
  );
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const pubKey = getSupabasePublishableKey();
  if (!url || !pubKey) return false;
  if (
    url.includes("your-project-ref") ||
    pubKey.includes("your-anon-public-key")
  ) {
    return false;
  }
  return url.startsWith("https://") || url.startsWith("http://");
}

export function isLocalPreviewMode(): boolean {
  if (isSupabaseConfigured()) return false;
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_PREVIEW !== "true"
  ) {
    return false;
  }
  return true;
}

export function getAppBaseUrl(requestHeaders?: Headers): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, "");
  if (requestHeaders) {
    const host =
      requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
    const proto = requestHeaders.get("x-forwarded-proto") || "http";
    if (host) return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}
