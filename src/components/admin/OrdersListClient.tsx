"use client";

import {
  AlertTriangle,
  Building2,
  Eye,
  Plus,
  Search,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  ORDER_STATUS_META,
  daysOverdue,
  formatDateDisplay,
  formatINR,
  isOrderOverdue,
} from "@/lib/constants";
import type { OrderListItem } from "@/lib/types";

const STATUS_TABS = [
  { id: "all", label: "All Orders" },
  { id: "active", label: "Active" },
  { id: "overdue", label: "Overdue" },
  { id: "booked", label: "Booked" },
  { id: "packed", label: "Packed" },
  { id: "delivered", label: "Delivered" },
  { id: "returned", label: "Returned" },
  { id: "cleaned", label: "Cleaned" },
  { id: "closed", label: "Closed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export function OrdersListClient({
  initialOrders,
  initialFilter = "all",
}: {
  initialOrders: OrderListItem[];
  initialFilter?: string;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [customerType, setCustomerType] = useState<"all" | "school" | "individual">(
    "all"
  );
  const [search, setSearch] = useState("");

  const filtered = initialOrders.filter((o) => {
    if (filter === "active" && ["closed", "cancelled"].includes(o.status)) {
      return false;
    }
    if (filter === "overdue" && !isOrderOverdue(o)) {
      return false;
    }
    if (
      filter !== "all" &&
      filter !== "active" &&
      filter !== "overdue" &&
      o.status !== filter
    ) {
      return false;
    }
    if (customerType !== "all" && o.customer_type !== customerType) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${o.order_number} ${o.customer_name} ${o.organization_name || ""} ${o.customer_phone} ${o.event_name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const overdueCount = initialOrders.filter((o) => isOrderOverdue(o)).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
            Rental Desk
          </p>
          <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
            Rental Orders ({initialOrders.length})
          </h2>
        </div>

        <Link
          href="/admin/orders/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-peacock-900 px-4 py-2.5 text-sm font-semibold text-ivory-50 shadow-xs transition hover:bg-peacock-800"
        >
          <Plus className="h-4 w-4" />
          New Rental Order
        </Link>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-peacock-900 text-ivory-50"
                  : tab.id === "overdue" && overdueCount > 0
                    ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    : "border border-ivory-300 bg-white text-slate-700 hover:bg-ivory-50"
              }`}
            >
              {tab.label}
              {tab.id === "overdue" && overdueCount > 0 ? ` (${overdueCount})` : ""}
            </button>
          );
        })}
      </div>

      {/* Search + Customer Type */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order #, school, customer name, phone, or event..."
            className="w-full rounded-xl border border-ivory-300 bg-white py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-peacock-700"
          />
        </div>
        <select
          aria-label="Filter by customer type"
          value={customerType}
          onChange={(e) =>
            setCustomerType(e.target.value as "all" | "school" | "individual")
          }
          className="rounded-xl border border-ivory-300 bg-white px-3.5 py-2.5 text-sm text-peacock-900"
        >
          <option value="all">All Customers</option>
          <option value="school">Schools / Academies</option>
          <option value="individual">Individual Customers</option>
        </select>
      </div>

      {/* Orders Table / Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-ivory-300 bg-white p-10 text-center">
          <p className="font-display text-lg font-semibold text-peacock-900">
            No orders match your filter
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try switching tabs or book a new costume order.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ivory-300 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-ivory-200 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Settlement</th>
                  <th className="px-4 py-3">Tracking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200">
                {filtered.map((o) => {
                  const overdue = isOrderOverdue(o);
                  const meta = ORDER_STATUS_META[o.status];
                  return (
                    <tr
                      key={o.id}
                      className="transition hover:bg-ivory-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="font-mono-num text-xs font-bold text-peacock-900 hover:text-peacock-700 hover:underline"
                        >
                          {o.order_number}
                        </Link>
                        {o.event_name && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {o.event_name}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          {o.customer_type === "school" ? (
                            <Building2 className="h-3.5 w-3.5 text-peacock-700" />
                          ) : (
                            <User className="h-3.5 w-3.5 text-marigold-600" />
                          )}
                          <span className="font-medium text-peacock-950">
                            {o.organization_name || o.customer_name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {o.organization_name ? `${o.customer_name} · ` : ""}
                          {o.customer_phone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="text-slate-700">
                          Pick: <strong>{formatDateDisplay(o.pickup_date)}</strong>
                        </p>
                        <p className="text-slate-500">
                          Ret: <strong>{formatDateDisplay(o.return_date)}</strong>
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-xs">
                        <span className="font-semibold text-peacock-900">
                          {o.total_units} pcs
                        </span>
                        <p className="text-[11px] text-slate-400">
                          {o.item_count} SKU(s)
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.bg} ${meta.text} ${meta.border}`}
                          >
                            {meta.label}
                          </span>
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              <AlertTriangle className="h-3 w-3" />
                              {daysOverdue(o.return_date)}d overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-xs">
                        <p className="text-slate-600">
                          Rent {formatINR(o.total_rent)}
                        </p>
                        {o.financials.balance_due > 0 ? (
                          <p className="font-bold text-rani-700">
                            Due {formatINR(o.financials.balance_due)}
                          </p>
                        ) : o.financials.refundable_deposit > 0 ? (
                          <p className="font-bold text-amber-700">
                            Refund {formatINR(o.financials.refundable_deposit)}
                          </p>
                        ) : (
                          <p className="font-semibold text-emerald-700">
                            Settled
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 px-2.5 py-1 font-medium text-peacock-900 hover:bg-ivory-100"
                        >
                          <Eye className="h-3.5 w-3.5 text-peacock-700" />
                          <span className="font-mono-num">
                            {o.tracking_total_views}
                          </span>
                          <span className="text-slate-400">views</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
