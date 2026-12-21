"use client";

import { Lock, Mail, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm({ isLocalPreview }: { isLocalPreview: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";
  const inactiveError = searchParams.get("error") === "inactive";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    inactiveError
      ? "Your account has been deactivated. Please contact the Owner."
      : null
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Sign-in failed.");
        setLoading(false);
        return;
      }
      const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-ivory-300 bg-white p-8 shadow-xl shadow-peacock-950/10">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-peacock-900 text-marigold-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rani-600">
            Staff & Owner Portal
          </p>
          <h1 className="font-display text-2xl font-semibold text-peacock-900">
            Om Sai Fancy Dress
          </h1>
        </div>
      </div>

      <p className="mb-6 text-sm text-slate-600">
        Sign in with the account provided by the shop Owner to manage costume
        stock, bookings, returns, and tracking links.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-peacock-900"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@omsaifancydress.in"
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 py-2.5 pl-10 pr-3.5 text-sm text-peacock-950 outline-none transition focus:border-peacock-700 focus:bg-white focus:ring-2 focus:ring-peacock-700/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-peacock-900"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 py-2.5 pl-10 pr-3.5 text-sm text-peacock-950 outline-none transition focus:border-peacock-700 focus:bg-white focus:ring-2 focus:ring-peacock-700/15"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-peacock-900 px-4 py-3 text-sm font-semibold text-ivory-50 shadow-sm transition hover:bg-peacock-800 disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign In to Desk"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-500">
        Accounts are created exclusively by the Owner. Public registration is disabled.
      </p>

      {isLocalPreview && (
        <div className="mt-5 rounded-2xl border border-marigold-500/40 bg-marigold-100/60 p-3.5 text-xs text-peacock-900">
          <p className="font-semibold text-peacock-950">
            Local Preview Accounts (Dev Only)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("owner@omsaifancydress.in");
                setPassword("Owner@1234");
              }}
              className="rounded-lg border border-peacock-900/20 bg-white px-2.5 py-1.5 font-medium text-peacock-900 hover:bg-ivory-50"
            >
              Fill Owner
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("staff@omsaifancydress.in");
                setPassword("Staff@1234");
              }}
              className="rounded-lg border border-peacock-900/20 bg-white px-2.5 py-1.5 font-medium text-peacock-900 hover:bg-ivory-50"
            >
              Fill Staff
            </button>
          </div>
          <p className="mt-1.5 font-mono-num text-[11px] text-slate-700">
            Owner: owner@omsaifancydress.in / Owner@1234
            <br />
            Staff: staff@omsaifancydress.in / Staff@1234
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-ivory-200 pt-4 text-center">
        <Link
          href="/"
          className="text-xs font-medium text-peacock-700 hover:underline"
        >
          ← Back to Om Sai Fancy Dress Showcase
        </Link>
      </div>
    </div>
  );
}
