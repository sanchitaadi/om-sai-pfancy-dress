"use client";

import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { formatINR, getCategoryLabel, getSizeLabel } from "@/lib/constants";
import type { OwnerReportSummary } from "@/lib/types";

export function ReportsClient({
  initialReport,
}: {
  initialReport: OwnerReportSummary;
}) {
  const [report, setReport] = useState<OwnerReportSummary>(initialReport);
  const [start, setStart] = useState(initialReport.period_start);
  const [end, setEnd] = useState(initialReport.period_end);
  const [loading, setLoading] = useState(false);

  async function loadRange(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/reports?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
      );
      const data = (await res.json()) as { report?: OwnerReportSummary };
      if (data.report) setReport(data.report);
    } finally {
      setLoading(false);
    }
  }

  function exportCsv() {
    const rows = [
      ["Metric", "Value"],
      ["Period Start", report.period_start],
      ["Period End", report.period_end],
      ["Total Orders", String(report.total_orders)],
      ["School Orders", String(report.school_orders)],
      ["Individual Orders", String(report.individual_orders)],
      ["Cancelled Orders", String(report.cancelled_orders)],
      ["Gross Rent Booked (INR)", String(report.gross_rent_booked)],
      ["Total Collected (INR)", String(report.total_collected)],
      ["Deposits Currently Held (INR)", String(report.deposits_currently_held)],
      ["Pending Balances (INR)", String(report.pending_balances)],
      ["Late Fees (INR)", String(report.total_late_fees)],
      ["Damage Charges (INR)", String(report.total_damage_charges)],
      ["Deposits Refunded (INR)", String(report.total_deposit_refunded)],
    ];
    const csv = rows.map((r) => r.map((x) => `"${x}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `om-sai-report-${report.period_start}-to-${report.period_end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
            Owner Analytics
          </p>
          <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
            Revenue, Deposits & Wardrobe Utilization
          </h2>
        </div>

        <form onSubmit={loadRange} className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-medium text-peacock-900"
          />
          <span className="text-xs text-slate-500">to</span>
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-medium text-peacock-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-peacock-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-peacock-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Apply
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-xs font-semibold text-peacock-900 hover:bg-ivory-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </form>
      </div>

      {/* Financial Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gross Rent Booked</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-peacock-900">
            {formatINR(report.gross_rent_booked)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.total_orders} orders ({report.school_orders} school ·{" "}
            {report.individual_orders} individual)
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Collected</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-emerald-700">
            {formatINR(report.total_collected)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Refunded: {formatINR(report.total_deposit_refunded)}
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Security Deposits Held
          </p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-marigold-600">
            {formatINR(report.deposits_currently_held)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active deposits refundable upon return
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Pending Balances & Fees
          </p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-rani-600">
            {formatINR(report.pending_balances)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Late: {formatINR(report.total_late_fees)} · Damage:{" "}
            {formatINR(report.total_damage_charges)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Rented Costumes */}
        <section className="rounded-2xl border border-ivory-300 bg-white p-5">
          <h3 className="font-display text-lg font-semibold text-peacock-900">
            Most Booked Costumes
          </h3>
          {report.top_costumes.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No bookings found in this date range.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-ivory-200">
              {report.top_costumes.map((c) => (
                <div
                  key={c.costume_id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-peacock-900">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {getCategoryLabel(c.category)} · {getSizeLabel(c.size)}
                    </p>
                  </div>
                  <div className="text-right font-mono-num">
                    <p className="font-semibold text-peacock-900">
                      {c.units_booked} pcs
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatINR(c.rent_generated)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Category Mix */}
        <section className="rounded-2xl border border-ivory-300 bg-white p-5">
          <h3 className="font-display text-lg font-semibold text-peacock-900">
            Revenue by Category
          </h3>
          {report.category_breakdown.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No category activity in this date range.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {report.category_breakdown.map((row) => {
                const maxRent = Math.max(
                  1,
                  ...report.category_breakdown.map((x) => x.rent_generated)
                );
                const pct = Math.round((row.rent_generated / maxRent) * 100);
                return (
                  <div key={row.category}>
                    <div className="flex items-center justify-between text-xs font-medium text-peacock-900">
                      <span>{getCategoryLabel(row.category)}</span>
                      <span className="font-mono-num">
                        {row.units_booked} pcs · {formatINR(row.rent_generated)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ivory-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-peacock-700 via-marigold-500 to-rani-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
