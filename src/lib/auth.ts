import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  DEV_SESSION_COOKIE,
  createDevSessionToken,
  localDb,
  verifyDevSessionToken,
} from "./local-store";
import { createSupabaseAdminClient } from "./supabase/admin";
import { isLocalPreviewMode, isSupabaseConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";
import type { AppRole, Profile } from "./types";

export async function getCurrentUserProfile(): Promise<Profile | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .eq("is_active", true)
      .single();

    return (profile as Profile) ?? null;
  }

  if (isLocalPreviewMode()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEV_SESSION_COOKIE)?.value;
    const userId = verifyDevSessionToken(token);
    if (!userId) return null;
    return localDb.getUserById(userId);
  }

  return null;
}

export async function requireAuth(): Promise<Profile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect("/login");
  }
  return profile;
}

export async function requireOwner(): Promise<Profile> {
  const profile = await requireAuth();
  if (profile.role !== "owner") {
    redirect("/admin?forbidden=owner");
  }
  return profile;
}

export async function requireApiAuth(): Promise<
  { profile: Profile; error: null } | { profile: null; error: Response }
> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return {
      profile: null,
      error: Response.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { profile, error: null };
}

export async function requireApiOwner(): Promise<
  { profile: Profile; error: null } | { profile: null; error: Response }
> {
  const auth = await requireApiAuth();
  if (auth.error) return auth;
  if (auth.profile.role !== "owner") {
    return {
      profile: null,
      error: Response.json(
        { error: "Owner permission required." },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export async function signInWithCredentials(
  email: string,
  password: string
): Promise<{ profile?: Profile; error?: string }> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: "Supabase client not initialized." };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      return { error: error?.message || "Invalid email or password." };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (!profile || !(profile as Profile).is_active) {
      await supabase.auth.signOut();
      return {
        error: "Your account is inactive or not authorized. Please contact the Owner.",
      };
    }

    return { profile: profile as Profile };
  }

  if (isLocalPreviewMode()) {
    const profile = localDb.authenticate(email, password);
    if (!profile) {
      return { error: "Invalid email or password, or account is deactivated." };
    }
    const cookieStore = await cookies();
    cookieStore.set(DEV_SESSION_COOKIE, createDevSessionToken(profile.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return { profile };
  }

  return {
    error:
      "Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  };
}

export async function signOutCurrentUser(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
    return;
  }
  if (isLocalPreviewMode()) {
    const cookieStore = await cookies();
    cookieStore.delete(DEV_SESSION_COOKIE);
  }
}

export async function listAllUsers(): Promise<Profile[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Profile[];
  }
  return localDb.listUsers();
}

export async function createManagedUser(input: {
  full_name: string;
  email: string;
  phone?: string | null;
  password: string;
  role: AppRole;
  created_by: string;
}): Promise<Profile> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY is required on the server to create user accounts."
      );
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.full_name.trim(),
        role: input.role,
      },
    });
    if (createErr || !created.user) {
      throw new Error(createErr?.message || "Failed to create Auth user.");
    }

    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .insert({
        id: created.user.id,
        full_name: input.full_name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone?.trim() || null,
        role: input.role,
        is_active: true,
        created_by: input.created_by,
      })
      .select("*")
      .single();

    if (profErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw new Error(profErr.message);
    }

    return profile as Profile;
  }

  return localDb.createUser(input);
}

export async function updateManagedUser(
  targetId: string,
  updates: {
    full_name?: string;
    phone?: string | null;
    role?: AppRole;
    is_active?: boolean;
    password?: string;
  }
): Promise<Profile> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to manage users.");
    }

    // Protect last active Owner
    const { data: current, error: fetchErr } = await admin
      .from("profiles")
      .select("*")
      .eq("id", targetId)
      .single();
    if (fetchErr || !current) throw new Error("User not found.");

    const cur = current as Profile;
    const nextRole = updates.role ?? cur.role;
    const nextActive = updates.is_active ?? cur.is_active;

    if (cur.role === "owner" && cur.is_active && (nextRole !== "owner" || !nextActive)) {
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "owner")
        .eq("is_active", true)
        .neq("id", targetId);
      if ((count ?? 0) === 0) {
        throw new Error("Cannot demote or deactivate the last active Owner account.");
      }
    }

    if (updates.password) {
      const { error: pwdErr } = await admin.auth.admin.updateUserById(targetId, {
        password: updates.password,
      });
      if (pwdErr) throw new Error(pwdErr.message);
    }

    const { data: updated, error: updErr } = await admin
      .from("profiles")
      .update({
        full_name: updates.full_name?.trim() || cur.full_name,
        phone: updates.phone !== undefined ? updates.phone?.trim() || null : cur.phone,
        role: nextRole,
        is_active: nextActive,
      })
      .eq("id", targetId)
      .select("*")
      .single();
    if (updErr) throw new Error(updErr.message);

    return updated as Profile;
  }

  return localDb.updateUser(targetId, updates);
}
