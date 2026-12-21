import { createClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, isSupabaseConfigured } from "./config";

export function createSupabaseAdminClient() {
  const secretKey = getSupabaseSecretKey();
  if (
    !isSupabaseConfigured() ||
    !secretKey ||
    secretKey.includes("your-service-role") ||
    secretKey.includes("paste-your-secret")
  ) {
    return null;
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
