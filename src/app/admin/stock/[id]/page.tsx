import { ArrowLeft, Calendar, History } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteCostumeButton } from "@/components/admin/DeleteCostumeButton";
import { requireAuth } from "@/lib/auth";
import {
  ORDER_STATUS_META,
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
} from "@/lib/constants";
import { autoCategorizeSize, getSizeCategoryMeta } from "@/lib/sizing";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function CostumeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuth();
  const { id } = await params;
  const detail = await repo.getCostumeDetail(id);
  if (!detail) notFound();

  const { costume, upcomingBookings, movements } = detail;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/stock"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Costume Stock
        </Link>
        <DeleteCostumeButton
          costumeId={costume.id}
          costumeName={costume.name}
          costumeSku={costume.sku}
        />
      </div>

      <div className="flex flex-col gap-6 rounded-3xl border border-ivory-300 bg-white p-6 sm:flex-row">
        <div className="h-44 w-36 shrink-0 overflow-hidden rounded-2xl border border-ivory-200 bg-peacock-900">
          {costume.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={costume.photo_url}
              alt={costume.name}
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-xs text-slate-400">
              {costume.sku}
            </span>
            <span className="rounded-full bg-peacock-100 px-2.5 py-0.5 text-xs font-medium text-peacock-900">
              {getCategoryLabel(costume.category)}
            </span>
            <span className="rounded-full bg-ivory-200 px-2.5 py-0.5 text-xs font-semibold text-peacock-900">
              Size: {getSizeLabel(costume.size, costume.size_label)}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                getSizeCategoryMeta(
                  costume.size_category ??
                    autoCategorizeSize(
                      getSizeLabel(costume.size, costume.size_label)
                    )
                ).badgeClass
              }`}
            >
              {
                getSizeCategoryMeta(
                  costume.size_category ??
                    autoCategorizeSize(
                      getSizeLabel(costume.size, costume.size_label)
                    )
                ).label
              }
            </span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold text-peacock-900">
            {costume.name}
          </h2>
          {costume.description && (
            <p className="mt-2 text-sm text-slate-600">{costume.description}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-6 font-mono-num text-sm">
            <div>
              <span className="text-xs text-slate-500">Rental Rate</span>
              <p className="font-bold text-peacock-900">
                {formatINR(costume.rent_amount)}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Purchasing Rate</span>
              <p className="font-bold text-rani-700">
                {formatINR(costume.purchase_amount ?? 0)}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500">
                Individual Security Deposit
              </span>
              <p className="font-bold text-peacock-900">
                {formatINR(costume.deposit_amount)}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Low-Stock Alert At</span>
              <p className="font-bold text-peacock-900">
                ≤ {costume.low_stock_threshold} units
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 6-status grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {[
          { label: "Total", val: costume.total_quantity },
          { label: "Available Today", val: costume.available_quantity },
          { label: "Reserved", val: costume.reserved_quantity },
          { label: "Rented", val: costume.rented_quantity },
          { label: "Cleaning", val: costume.active_cleaning_quantity },
          { label: "Damaged", val: costume.damaged_quantity },
          { label: "Lost", val: costume.lost_quantity },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-ivory-300 bg-white p-3.5 text-center"
          >
            <p className="text-[11px] text-slate-500">{item.label}</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-peacock-900">
              {item.val}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-peacock-700" />
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              Active & Upcoming Reservations
            </h3>
          </div>
          {upcomingBookings.length === 0 ? (
            <p className="text-sm text-slate-500">
              No active or upcoming bookings for this costume.
            </p>
          ) : (
            <div className="divide-y divide-ivory-200">
              {upcomingBookings.map((b) => {
                const meta = ORDER_STATUS_META[b.status];
                return (
                  <Link
                    key={`${b.order_id}-${b.pickup_date}`}
                    href={`/admin/orders/${b.order_id}`}
                    className="flex items-center justify-between py-3 text-sm hover:bg-ivory-50/70"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-peacock-900">
                          {b.order_number}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.bg} ${meta.text} ${meta.border}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {b.customer_label}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateDisplay(b.pickup_date)} →{" "}
                        {formatDateDisplay(b.return_date)}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-peacock-900">
                      × {b.quantity}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-ivory-300 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-rani-600" />
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              Stock Movement Ledger
            </h3>
          </div>
          {movements.length === 0 ? (
            <p className="text-sm text-slate-500">
              No manual stock adjustments recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-ivory-200">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold capitalize text-peacock-900">
                      {m.movement_type.replace(/_/g, " ")}
                    </p>
                    {m.note && <p className="text-slate-500">{m.note}</p>}
                    <p className="text-[11px] text-slate-400">
                      {formatDateTimeDisplay(m.created_at)}
                    </p>
                  </div>
                  <span className="font-mono-num font-bold text-peacock-900">
                    {m.quantity_delta} unit(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
