"use client";

import {
  CheckCircle2,
  KeyRound,
  Save,
  Shield,
  Store,
  UserPlus,
  Users,
} from "lucide-react";
import { useState } from "react";
import { formatDateDisplay } from "@/lib/constants";
import type { AppRole, Profile, ShopSettings } from "@/lib/types";

interface Props {
  initialUsers: Profile[];
  initialSettings: ShopSettings;
  currentOwnerId: string;
}

export function UsersAndSettingsClient({
  initialUsers,
  initialSettings,
  currentOwnerId,
}: Props) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [settings, setSettings] = useState<ShopSettings>(initialSettings);
  const [tab, setTab] = useState<"users" | "settings">("users");

  // New user form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("staff");
  const [creating, setCreating] = useState(false);
  const [userMsg, setUserMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Password reset modal inline state
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  // Settings state
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setUserMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone: phone || null,
          password,
          role,
        }),
      });
      const data = (await res.json()) as { user?: Profile; error?: string };
      if (!res.ok || !data.user) {
        setUserMsg({ type: "err", text: data.error || "Could not create account." });
      } else {
        setUsers((prev) => [...prev, data.user!]);
        setFullName("");
        setEmail("");
        setPhone("");
        setPassword("");
        setRole("staff");
        setUserMsg({
          type: "ok",
          text: `Created ${data.user.role} account for ${data.user.full_name}.`,
        });
      }
    } catch {
      setUserMsg({ type: "err", text: "Network error creating account." });
    } finally {
      setCreating(false);
    }
  }

  async function handlePatchUser(
    targetId: string,
    payload: Partial<{ role: AppRole; is_active: boolean; password: string }>
  ) {
    setUserMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: Profile; error?: string };
      if (!res.ok || !data.user) {
        setUserMsg({ type: "err", text: data.error || "Update failed." });
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === targetId ? data.user! : u)));
      setResetUserId(null);
      setResetPassword("");
      setUserMsg({
        type: "ok",
        text: `Updated ${data.user.full_name} successfully.`,
      });
    } catch {
      setUserMsg({ type: "err", text: "Network error updating user." });
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_name: settings.shop_name,
          tagline: settings.tagline,
          public_phone: settings.public_phone,
          whatsapp_number: settings.whatsapp_number,
          invoice_address: settings.invoice_address,
          invoice_footer_terms: settings.invoice_footer_terms,
          default_daily_late_fee: Number(settings.default_daily_late_fee),
        }),
      });
      const data = (await res.json()) as { settings?: ShopSettings; error?: string };
      if (!res.ok || !data.settings) {
        setSettingsMsg({ type: "err", text: data.error || "Save failed." });
      } else {
        setSettings(data.settings);
        setSettingsMsg({ type: "ok", text: "Shop settings updated." });
      }
    } catch {
      setSettingsMsg({ type: "err", text: "Network error saving settings." });
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
            Owner Controls
          </p>
          <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
            Users & Shop Settings
          </h2>
        </div>

        <div className="inline-flex rounded-xl border border-ivory-300 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "users"
                ? "bg-peacock-900 text-ivory-50"
                : "text-slate-600 hover:text-peacock-900"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Team Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "settings"
                ? "bg-peacock-900 text-ivory-50"
                : "text-slate-600 hover:text-peacock-900"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Shop & Invoice Settings
          </button>
        </div>
      </div>

      {tab === "users" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Create Account Form */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5 lg:col-span-4">
            <div className="mb-4 flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-peacock-700" />
              <h3 className="font-display text-lg font-semibold text-peacock-900">
                Create Account
              </h3>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Public sign-up is disabled. Only Owner accounts can provision new
              Staff or co-Owner logins.
            </p>

            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Full Name
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Suresh Patil"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="suresh@omsaifancydress.in"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Phone (Optional)
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Initial Password (min 8 chars)
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as AppRole)}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                >
                  <option value="staff">Staff (Orders, Stock, Returns)</option>
                  <option value="owner">Owner (Full Access, Reports, Users)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-peacock-900 px-4 py-2.5 text-sm font-semibold text-ivory-50 transition hover:bg-peacock-800 disabled:opacity-60"
              >
                {creating ? "Creating..." : "Create Account"}
              </button>
            </form>
          </section>

          {/* Users Directory */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-marigold-600" />
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Registered Team Members
                </h3>
              </div>
            </div>

            {userMsg && (
              <div
                className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  userMsg.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {userMsg.text}
              </div>
            )}

            <div className="divide-y divide-ivory-200">
              {users.map((u) => {
                const isSelf = u.id === currentOwnerId;
                return (
                  <div
                    key={u.id}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-peacock-900">
                          {u.full_name}
                        </p>
                        {isSelf && (
                          <span className="rounded-full bg-ivory-200 px-2 py-0.5 text-[10px] font-semibold text-peacock-900">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            u.role === "owner"
                              ? "bg-marigold-100 text-peacock-900"
                              : "bg-peacock-100 text-peacock-900"
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {u.email} {u.phone ? `· ${u.phone}` : ""}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Added {formatDateDisplay(u.created_at)}
                      </p>

                      {resetUserId === u.id && (
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="password"
                            minLength={8}
                            value={resetPassword}
                            onChange={(e) => setResetPassword(e.target.value)}
                            placeholder="New password (min 8)"
                            className="rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs outline-none focus:border-peacock-700"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (resetPassword.length >= 8) {
                                handlePatchUser(u.id, { password: resetPassword });
                              }
                            }}
                            className="rounded-lg bg-peacock-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetUserId(null);
                              setResetPassword("");
                            }}
                            className="text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Role for ${u.full_name}`}
                        value={u.role}
                        onChange={(e) =>
                          handlePatchUser(u.id, { role: e.target.value as AppRole })
                        }
                        className="rounded-lg border border-ivory-300 bg-ivory-50 px-2.5 py-1.5 text-xs font-medium text-peacock-900"
                      >
                        <option value="staff">Staff</option>
                        <option value="owner">Owner</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setResetUserId(u.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-ivory-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Reset Password
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handlePatchUser(u.id, { is_active: !u.is_active })
                        }
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                          u.is_active
                            ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {u.is_active ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <section className="rounded-2xl border border-ivory-300 bg-white p-6">
          <form onSubmit={handleSaveSettings} className="space-y-4">
            {settingsMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                  settingsMsg.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {settingsMsg.text}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Shop Name
                </label>
                <input
                  required
                  value={settings.shop_name}
                  onChange={(e) =>
                    setSettings({ ...settings, shop_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Tagline
                </label>
                <input
                  required
                  value={settings.tagline}
                  onChange={(e) =>
                    setSettings({ ...settings, tagline: e.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Public Contact Phone (shown on Tracking & Invoices)
                </label>
                <input
                  required
                  value={settings.public_phone}
                  onChange={(e) =>
                    setSettings({ ...settings, public_phone: e.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  WhatsApp Number (Country code + digits, e.g. 919820045108)
                </label>
                <input
                  required
                  value={settings.whatsapp_number}
                  onChange={(e) =>
                    setSettings({ ...settings, whatsapp_number: e.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm font-mono-num outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Shop Address (for Printable Invoices)
                </label>
                <input
                  required
                  value={settings.invoice_address}
                  onChange={(e) =>
                    setSettings({ ...settings, invoice_address: e.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Default Daily Late Fee (₹ per day)
                </label>
                <input
                  type="number"
                  min={0}
                  step="10"
                  value={settings.default_daily_late_fee}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      default_daily_late_fee: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm font-mono-num outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Invoice Footer Terms & Deposit Policy
                </label>
                <textarea
                  rows={3}
                  value={settings.invoice_footer_terms}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      invoice_footer_terms: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-xl bg-peacock-900 px-5 py-2.5 text-sm font-semibold text-ivory-50 transition hover:bg-peacock-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? "Saving..." : "Save Shop Settings"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
