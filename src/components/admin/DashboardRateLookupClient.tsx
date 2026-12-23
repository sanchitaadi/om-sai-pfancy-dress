"use client";

import { IndianRupee, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatINR, getCategoryLabel, getSizeLabel } from "@/lib/constants";
import {
  SIZE_CATEGORIES,
  autoCategorizeSize,
  getSizeCategoryMeta,
} from "@/lib/sizing";
import type { CostumeWithAvailability } from "@/lib/types";

type RateViewMode = "both" | "rental" | "purchase";

export function DashboardRateLookupClient({
  costumes,
}: {
  costumes: CostumeWithAvailability[];
}) {
  const [rateMode, setRateMode] = useState<RateViewMode>("both");
  const [search, setSearch] = useState("");
  const [sizeCat, setSizeCat] = useState("all");

  const filtered = costumes.filter((c) => {
    const sizeLabel = getSizeLabel(c.size, c.size_label);
    const cat = c.size_category ?? autoCategorizeSize(sizeLabel);
    if (sizeCat !== "all" && cat !== sizeCat) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay =
        `${c.name} ${c.sku} ${sizeLabel} ${getCategoryLabel(c.category)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <section className="rounded-2xl border border-ivory-300 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-marigold-600" />
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              Costume Rate Sheet (Rental & Purchasing)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Quick counter lookup for Rental Rate, Purchasing Rate, and live
            today&apos;s stock. School orders carry ₹0 deposit.
          </p>
        </div>

        {/* Rate Mode Switcher */}
        <div className="inline-flex rounded-xl border border-ivory-300 bg-ivory-50 p-1 text-xs font-semibold">
          {[
            { id: "both" as const, label: "Both Rates" },
            { id: "rental" as const, label: "Rental Rate" },
            { id: "purchase" as const, label: "Purchasing Rate" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRateMode(opt.id)}
              className={`rounded-lg px-3 py-1.5 transition ${
                rateMode === opt.id
                  ? "bg-peacock-900 text-marigold-300 shadow-2xs"
                  : "text-slate-600 hover:text-peacock-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Filters */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Quick lookup by costume name, SKU, or size..."
            className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 py-2 pl-9 pr-3 text-xs outline-none focus:border-peacock-700 focus:bg-white"
          />
        </div>
        <select
          aria-label="Filter rate sheet by size category"
          value={sizeCat}
          onChange={(e) => setSizeCat(e.target.value)}
          className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-xs text-peacock-900"
        >
          <option value="all">All Size Categories</option>
          {SIZE_CATEGORIES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-xs">
          <thead>
            <tr className="border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2.5 pr-3">Costume</th>
              <th className="py-2.5 pr-3">Size & Category</th>
              <th className="py-2.5 pr-3 text-right">Avail Today</th>
              {(rateMode === "both" || rateMode === "rental") && (
                <th className="py-2.5 pr-3 text-right">Rental Rate</th>
              )}
              {(rateMode === "both" || rateMode === "purchase") && (
                <th className="py-2.5 pr-3 text-right">Purchasing Rate</th>
              )}
              <th className="py-2.5 pr-3 text-right">Indiv. Deposit</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200">
            {filtered.slice(0, 8).map((c) => {
              const sizeLabel = getSizeLabel(c.size, c.size_label);
              const sizeMeta = getSizeCategoryMeta(
                c.size_category ?? autoCategorizeSize(sizeLabel)
              );
              return (
                <tr key={c.id} className="hover:bg-ivory-50/70">
                  <td className="py-2.5 pr-3">
                    <Link
                      href={`/admin/stock/${c.id}`}
                      className="font-semibold text-peacock-900 hover:underline"
                    >
                      {c.name}
                    </Link>
                    <p className="text-[11px] text-slate-400">
                      {getCategoryLabel(c.category)} · {c.sku}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="font-medium text-peacock-900">
                      {sizeLabel}
                    </span>
                    <span
                      className={`ml-1.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sizeMeta.badgeClass}`}
                    >
                      {sizeMeta.shortLabel}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-num font-bold">
                    <span
                      className={
                        c.available_quantity === 0
                          ? "text-rose-700"
                          : c.is_low_stock
                            ? "text-amber-700"
                            : "text-emerald-700"
                      }
                    >
                      {c.available_quantity} / {c.total_quantity}
                    </span>
                  </td>
                  {(rateMode === "both" || rateMode === "rental") && (
                    <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-peacock-900">
                      {formatINR(c.rent_amount)}
                    </td>
                  )}
                  {(rateMode === "both" || rateMode === "purchase") && (
                    <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-rani-700">
                      {formatINR(c.purchase_amount ?? 0)}
                    </td>
                  )}
                  <td className="py-2.5 pr-3 text-right font-mono-num text-slate-500">
                    {formatINR(c.deposit_amount)}
                  </td>
                  <td className="py-2.5 text-right">
                    <Link
                      href={`/admin/orders/new?mode=${rateMode === "purchase" ? "purchase" : "rental"}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-peacock-900 hover:bg-ivory-100"
                    >
                      <ShoppingBag className="h-3 w-3 text-peacock-700" />
                      Order
                    </Link>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No costumes match your lookup.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > 8 && (
        <div className="mt-3 text-right">
          <Link
            href="/admin/stock"
            className="text-xs font-semibold text-peacock-700 hover:underline"
          >
            View all {filtered.length} costumes in Stock →
          </Link>
        </div>
      )}
    </section>
  );
}
