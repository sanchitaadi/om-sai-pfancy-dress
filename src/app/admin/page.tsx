import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  PackageCheck,
  RotateCcw,
  Shirt,
} from "lucide-react";
import Link from "next/link";
import { DashboardRateLookupClient } from "@/components/admin/DashboardRateLookupClient";
import { requireAuth } from "@/lib/auth";
import {
  ORDER_STATUS_META,
  daysOverdue,
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  isOrderOverdue,
  todayISO,
} from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string }>;
}) {
  const profile = await requireAuth();
  const params = await searchParams;
  const today = todayISO();

  const [orders, costumes, notifications] = await Promise.all([
    repo.listOrders(),
    repo.listCostumesWithAvailability(today, today),
    repo.listNotifications(8),
  ]);

  const overdueOrders = orders.filter((o) => isOrderOverdue(o));
  const todayPickups = orders.filter(
    (o) =>
      (o.status === "booked" || o.status === "packed") && o.pickup_date <= today
  );
  const upcomingPickups = orders.filter(
    (o) =>
      (o.status === "booked" || o.status === "packed") && o.pickup_date > today
  );
  const todayReturns = orders.filter(
    (o) => o.status === "delivered" && o.return_date === today
  );
  const lowStockCostumes = costumes.filter((c) => c.is_low_stock);
  const activeOrdersCount = orders.filter(
    (o) => !["closed", "cancelled"].includes(o.status)
  ).length;
  const unitsOutNow = costumes.reduce((sum, c) => sum + c.rented_quantity, 0);
  const pendingBalanceTotal = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.financials.balance_due, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {params.forbidden === "owner" && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          Access restricted: Reports and User Management are available to{" "}
          <strong>Owner</strong> accounts only.
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
            Wardrobe Operations · {formatDateDisplay(today)}
          </p>
          <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
            Namaste, {profile.full_name.split(" ")[0]}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/stock"
            className="rounded-xl border border-ivory-300 bg-white px-4 py-2 text-sm font-medium text-peacock-900 transition hover:border-peacock-700/40"
          >
            Check Availability
          </Link>
          <Link
            href="/admin/orders/new"
            className="rounded-xl bg-peacock-900 px-4 py-2 text-sm font-semibold text-ivory-50 transition hover:bg-peacock-800"
          >
            + Book Order
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Orders</span>
            <PackageCheck className="h-4 w-4 text-peacock-700" />
          </div>
          <p className="mt-2 font-mono-num text-3xl font-bold text-peacock-900">
            {activeOrdersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {todayPickups.length} due for pickup · {todayReturns.length} returning today
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>Overdue Returns</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 font-mono-num text-3xl font-bold text-rose-700">
            {overdueOrders.length}
          </p>
          <p className="mt-1 text-xs text-rose-700/80">
            {overdueOrders.length > 0
              ? "Immediate follow-up recommended"
              : "All returns are on schedule"}
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Costumes Out Now</span>
            <Shirt className="h-4 w-4 text-marigold-600" />
          </div>
          <p className="mt-2 font-mono-num text-3xl font-bold text-peacock-900">
            {unitsOutNow}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lowStockCostumes.length} costume SKUs at low stock
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Balances</span>
            <CalendarClock className="h-4 w-4 text-rani-600" />
          </div>
          <p className="mt-2 font-mono-num text-3xl font-bold text-peacock-900">
            {formatINR(pendingBalanceTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across open rental orders</p>
        </div>
      </div>

      {/* Overdue Alert Banner */}
      {overdueOrders.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              <h3 className="font-display text-lg font-semibold text-rose-900">
                Overdue Returns ({overdueOrders.length})
              </h3>
            </div>
            <Link
              href="/admin/orders?filter=overdue"
              className="text-xs font-semibold text-rose-700 hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="divide-y divide-rose-100">
            {overdueOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-peacock-900">
                      {order.order_number}
                    </span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                      {daysOverdue(order.return_date)} day(s) late
                    </span>
                    <span className="text-sm font-medium text-slate-800">
                      {order.organization_name || order.customer_name}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Due {formatDateDisplay(order.return_date)} · {order.total_units}{" "}
                    costumes · {order.customer_phone}
                  </p>
                </div>
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  Process Return <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Two-column Operations Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pickups Queue */}
        <section className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              Pickups & Deliveries Due
            </h3>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-peacock-700 hover:underline"
            >
              All orders →
            </Link>
          </div>
          {todayPickups.length === 0 && upcomingPickups.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-ivory-50 p-4 text-sm text-slate-600">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              No pending pickups scheduled.
            </div>
          ) : (
            <div className="divide-y divide-ivory-200">
              {[...todayPickups, ...upcomingPickups.slice(0, 4)].map((o) => {
                const meta = ORDER_STATUS_META[o.status];
                return (
                  <Link
                    key={o.id}
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:bg-ivory-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-peacock-900">
                          {o.order_number}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.bg} ${meta.text} ${meta.border}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
                        {o.organization_name || o.customer_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Pickup {formatDateDisplay(o.pickup_date)} · {o.total_units} pcs
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-xs font-semibold text-peacock-900">
                        Due {formatINR(o.financials.balance_due)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {o.fulfillment_method}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Returns Today + Low Stock */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-peacock-700" />
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Returns Due Today ({todayReturns.length})
                </h3>
              </div>
            </div>
            {todayReturns.length === 0 ? (
              <p className="rounded-xl bg-ivory-50 p-3.5 text-sm text-slate-600">
                No rentals scheduled to return today.
              </p>
            ) : (
              <div className="divide-y divide-ivory-200">
                {todayReturns.map((o) => (
                  <Link
                    key={o.id}
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between py-2.5 text-sm hover:text-peacock-700"
                  >
                    <div>
                      <span className="font-mono-num text-xs font-bold text-peacock-900">
                        {o.order_number}
                      </span>{" "}
                      · {o.organization_name || o.customer_name}
                    </div>
                    <span className="text-xs font-medium text-peacock-700">
                      Inspect →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-peacock-900">
                Low-Stock Alerts ({lowStockCostumes.length})
              </h3>
              <Link
                href="/admin/stock?lowStock=1"
                className="text-xs font-semibold text-peacock-700 hover:underline"
              >
                Manage stock →
              </Link>
            </div>
            {lowStockCostumes.length === 0 ? (
              <p className="text-sm text-slate-600">
                All costume SKUs are comfortably above low-stock thresholds.
              </p>
            ) : (
              <div className="space-y-2">
                {lowStockCostumes.slice(0, 5).map((c) => (
                  <Link
                    key={c.id}
                    href={`/admin/stock/${c.id}`}
                    className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs transition hover:bg-amber-50"
                  >
                    <span className="font-medium text-peacock-950">
                      {c.name}{" "}
                      <span className="text-slate-500">({c.sku})</span>
                    </span>
                    <span className="font-mono-num font-bold text-amber-800">
                      {c.available_quantity} / {c.total_quantity} avail
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Counter Rate Sheet (Rental vs Purchasing Rate) */}
      <DashboardRateLookupClient costumes={costumes} />

      {/* Recent Tracking Activity */}
      <section className="rounded-2xl border border-ivory-300 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <Eye className="h-4 w-4 text-rani-600" />
          <h3 className="font-display text-lg font-semibold text-peacock-900">
            Recent Customer Tracking Opens
          </h3>
        </div>
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            First-open notifications appear here in real time when customers open
            their public tracking links.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {notifications.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-ivory-200 bg-ivory-50/70 p-3.5 text-xs"
              >
                <p className="font-semibold text-peacock-900">{n.title}</p>
                <p className="mt-1 text-slate-600">{n.body}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{formatDateTimeDisplay(n.created_at)}</span>
                  {n.order_id && (
                    <Link
                      href={`/admin/orders/${n.order_id}`}
                      className="font-semibold text-peacock-700 hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
