import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./config";

export function createSupabaseAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (
    !isSupabaseConfigured() ||
    !serviceKey ||
    serviceKey.includes("your-service-role")
  ) {
    return null;
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
