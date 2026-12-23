import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintInvoiceButton } from "@/components/admin/PrintInvoiceButton";
import { requireAuth } from "@/lib/auth";
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  formatDateDisplay,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
} from "@/lib/constants";
import { repo } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function OrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuth();
  const { id } = await params;
  const [order, shop] = await Promise.all([
    repo.getOrderDetail(id),
    repo.getShopSettings(),
  ]);

  if (!order) notFound();

  const isSchool = order.customer_type === "school";
  const deliveryCharge = Number(order.delivery_charge ?? 0);
  const showDeposit = !isSchool || order.deposit_required > 0;
  const groupNameById = new Map(
    (order.groups ?? []).map((g) => [
      g.id,
      g.teacher_name ? `${g.group_name} (${g.teacher_name})` : g.group_name,
    ])
  );
  const grandTotal =
    Number(order.total_rent) +
    deliveryCharge +
    (showDeposit ? Number(order.deposit_required) : 0);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link
          href={`/admin/orders/${order.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Order
        </Link>
        <PrintInvoiceButton />
      </div>

      <article className="print-sheet rounded-3xl border border-ivory-300 bg-white p-8 shadow-sm sm:p-10">
        {/* Letterhead */}
        <header className="flex flex-col justify-between gap-4 border-b-2 border-peacock-900 pb-6 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2 text-peacock-900">
              <Sparkles className="h-5 w-5 text-marigold-500" />
              <h1 className="font-display text-3xl font-bold tracking-tight">
                {shop.shop_name}
              </h1>
            </div>
            <p className="mt-1 text-xs font-medium text-rani-700">
              {shop.tagline}
            </p>
            <p className="mt-2 max-w-sm text-xs text-slate-600">
              {shop.invoice_address}
            </p>
            <p className="mt-0.5 font-mono-num text-xs text-slate-600">
              Phone / WhatsApp: {shop.public_phone}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Rental Invoice
            </p>
            <p className="mt-1 font-mono-num text-xl font-bold text-peacock-900">
              {order.order_number}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Issued: {formatDateDisplay(order.created_at)}
            </p>
            <p className="mt-1 inline-block rounded-full border border-ivory-300 bg-ivory-50 px-2.5 py-0.5 text-[11px] font-semibold text-peacock-900">
              Status: {ORDER_STATUS_META[order.status].label}
            </p>
          </div>
        </header>

        {/* Bill To + Dates */}
        <section className="mt-6 grid gap-6 border-b border-ivory-200 pb-6 sm:grid-cols-2">
          <div className="text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-400">
              Billed To ({order.customer_type})
            </p>
            <p className="mt-1.5 text-base font-bold text-peacock-900">
              {order.organization_name || order.customer_name}
            </p>
            {order.organization_name && (
              <p className="text-slate-700">Attn: {order.customer_name}</p>
            )}
            <p className="mt-0.5 font-mono-num text-slate-600">
              {order.customer_phone}
            </p>
            {order.customer_address && (
              <p className="mt-0.5 text-slate-600">{order.customer_address}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-ivory-200 bg-ivory-50/70 p-4 text-xs">
            <div>
              <p className="text-slate-400">Event / Occasion</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {order.event_name || "Fancy Dress Event"}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Event Date</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.event_date)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Pickup / Delivery</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.pickup_date)} ({order.fulfillment_method})
              </p>
            </div>
            <div>
              <p className="text-slate-400">Return Due Date</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.return_date)}
              </p>
            </div>
          </div>
        </section>

        {/* Line Items Table */}
        <section className="mt-6">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-peacock-900/20 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5">#</th>
                <th className="py-2.5">Costume & Details</th>
                <th className="py-2.5">Size</th>
                <th className="py-2.5 text-right">Qty</th>
                <th className="py-2.5 text-right">Rate / Pc</th>
                {showDeposit && (
                  <th className="py-2.5 text-right">Dep / Pc</th>
                )}
                <th className="py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {order.items.map((item, idx) => {
                const grpLabel = item.group_id
                  ? groupNameById.get(item.group_id)
                  : null;
                return (
                  <tr key={item.id}>
                    <td className="py-3 font-mono-num text-slate-400">{idx + 1}</td>
                    <td className="py-3">
                      <p className="font-semibold text-peacock-900">
                        {item.costume_name_snapshot}
                        {item.rate_type === "purchase" && (
                          <span className="ml-1.5 rounded bg-rani-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rani-700">
                            Purchase
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {getCategoryLabel(item.category_snapshot)}
                        {grpLabel ? ` · Group: ${grpLabel}` : ""}
                      </p>
                    </td>
                    <td className="py-3">
                      {getSizeLabel(item.size_snapshot, item.size_label)}
                    </td>
                    <td className="py-3 text-right font-mono-num font-semibold">
                      {item.quantity}
                    </td>
                    <td className="py-3 text-right font-mono-num">
                      {formatINR(item.unit_rent)}
                    </td>
                    {showDeposit && (
                      <td className="py-3 text-right font-mono-num">
                        {formatINR(item.unit_deposit)}
                      </td>
                    )}
                    <td className="py-3 text-right font-mono-num font-semibold text-peacock-900">
                      {formatINR(item.line_rent_total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* Totals & Payment History */}
        <section className="mt-6 grid gap-6 border-t border-ivory-200 pt-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Payment & Refund Entries
            </p>
            {order.payments.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No payments recorded yet.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5 text-xs">
                {order.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between border-b border-ivory-100 pb-1"
                  >
                    <span>
                      {PAYMENT_TYPE_LABELS[p.payment_type]} ·{" "}
                      <span className="text-slate-500">
                        {PAYMENT_METHOD_LABELS[p.method]} (
                        {formatDateDisplay(p.created_at)})
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold">
                      {p.payment_type === "deposit_refund" ? "−" : "+"}
                      {formatINR(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5 rounded-2xl bg-ivory-50 p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal Rent</span>
              <span className="font-mono-num">
                {formatINR(order.subtotal_rent)}
              </span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-mono-num">
                  −{formatINR(order.discount_amount)}
                </span>
              </div>
            )}
            <div className="flex justify-between font-semibold">
              <span>Rent / Costume Charges</span>
              <span className="font-mono-num">{formatINR(order.total_rent)}</span>
            </div>
            {(isSchool || deliveryCharge > 0) && (
              <div className="flex justify-between">
                <span className="text-slate-600">Delivery Charges</span>
                <span className="font-mono-num">
                  {formatINR(deliveryCharge)}
                </span>
              </div>
            )}
            {showDeposit ? (
              <div className="flex justify-between">
                <span className="text-slate-600">Security Deposit</span>
                <span className="font-mono-num">
                  {formatINR(order.deposit_required)}
                </span>
              </div>
            ) : (
              <div className="flex justify-between text-emerald-700">
                <span>Security Deposit</span>
                <span className="font-medium">Not required (School)</span>
              </div>
            )}
            <div className="flex justify-between border-t border-ivory-200 pt-1.5 font-semibold text-peacock-900">
              <span>Total Amount</span>
              <span className="font-mono-num">{formatINR(grandTotal)}</span>
            </div>
            {order.late_fee > 0 && (
              <div className="flex justify-between text-rose-700">
                <span>Late Return Fee</span>
                <span className="font-mono-num">{formatINR(order.late_fee)}</span>
              </div>
            )}
            {order.damage_charge > 0 && (
              <div className="flex justify-between text-rose-700">
                <span>Damage / Loss Charge</span>
                <span className="font-mono-num">
                  {formatINR(order.damage_charge)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-ivory-300 pt-2">
              <span className="text-slate-600">Booking / Paid Amount</span>
              <span className="font-mono-num font-semibold text-emerald-700">
                {formatINR(order.financials.total_collected)}
              </span>
            </div>
            {order.deposit_refunded > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Deposit Refunded</span>
                <span className="font-mono-num">
                  {formatINR(order.deposit_refunded)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-peacock-900/20 pt-2 text-sm font-bold text-peacock-900">
              <span>
                {order.financials.refundable_deposit > 0
                  ? "Refundable Deposit Due"
                  : "Balance Due"}
              </span>
              <span className="font-mono-num">
                {formatINR(
                  order.financials.refundable_deposit > 0
                    ? order.financials.refundable_deposit
                    : order.financials.balance_due
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Terms & Signature */}
        <footer className="mt-8 border-t border-ivory-200 pt-5 text-[11px] text-slate-500">
          <p className="font-semibold text-peacock-900">Rental Terms & Care</p>
          <p className="mt-1 leading-relaxed">{shop.invoice_footer_terms}</p>
          <div className="mt-8 flex items-end justify-between pt-4">
            <div>
              <div className="h-px w-40 bg-slate-300" />
              <p className="mt-1">Customer Signature</p>
            </div>
            <div className="text-right">
              <div className="ml-auto h-px w-40 bg-slate-300" />
              <p className="mt-1">For {shop.shop_name}</p>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}
