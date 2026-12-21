"use client";

import {
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  MessageCircle,
  Package,
  Phone,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import {
  ORDER_STATUS_META,
  ORDER_TIMELINE_STEPS,
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
} from "@/lib/constants";
import type { PublicTrackingPayload } from "@/lib/types";
import { TrackingVisitBeacon } from "./TrackingVisitBeacon";

interface Props {
  token: string;
  data: PublicTrackingPayload;
  stageSlot?: React.ReactNode;
}

export function TrackingPageClient({ token, data, stageSlot }: Props) {
  const contactWhatsappUrl = data.shop_whatsapp
    ? `https://wa.me/${data.shop_whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
        data.order_number
          ? `Hello ${data.shop_name}, I have a question regarding order ${data.order_number}.`
          : `Hello ${data.shop_name}, I need help with my costume rental order.`
      )}`
    : null;

  const contactTelUrl = data.shop_phone
    ? `tel:${data.shop_phone.replace(/[^+\d]/g, "")}`
    : null;

  if (data.state !== "ok") {
    const title =
      data.state === "expired"
        ? "This Tracking Link Has Expired"
        : data.state === "revoked"
          ? "This Tracking Link Is No Longer Active"
          : "Order Tracking Link Not Found";
    const subtitle =
      data.state === "expired"
        ? "For customer privacy, order tracking links expire 30 days after an order is closed."
        : data.state === "revoked"
          ? "This link was replaced or revoked by the shop. Please ask Om Sai Fancy Dress for your updated link."
          : "Please check the tracking link shared on WhatsApp or contact Om Sai Fancy Dress for assistance.";

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-peacock-900 px-4 py-12 text-center">
        <div className="w-full max-w-md rounded-3xl border border-marigold-400/25 bg-ivory-50 p-8 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-peacock-900 text-marigold-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-rani-600">
            {data.shop_name}
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-peacock-900">
            {title}
          </h1>
          <p className="mt-3 text-sm text-slate-600">{subtitle}</p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {contactWhatsappUrl && (
              <a
                href={contactWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Contact on WhatsApp
              </a>
            )}
            {contactTelUrl && (
              <a
                href={contactTelUrl}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-peacock-900/20 bg-white px-4 py-2.5 text-sm font-semibold text-peacock-900"
              >
                <Phone className="h-4 w-4" />
                Call Shop
              </a>
            )}
          </div>

          <Link
            href="/"
            className="mt-6 inline-block text-xs font-medium text-peacock-700 hover:underline"
          >
            Visit {data.shop_name} →
          </Link>
        </div>
      </div>
    );
  }

  const status = data.status!;
  const statusMeta = ORDER_STATUS_META[status];
  const currentIndex = ORDER_TIMELINE_STEPS.findIndex(
    (s) => s.status === status
  );
  const timelineTimestampByStatus = new Map(
    (data.timeline ?? []).map((t) => [t.status, t.at])
  );
  const balanceDue = data.balance_due ?? 0;
  const refundableDeposit = data.refundable_deposit ?? 0;

  return (
    <div className="min-h-screen bg-ivory-100 pb-16">
      {/* Client-side post-hydration visit logger (ignores bots & staff) */}
      <TrackingVisitBeacon token={token} />

      {/* Festive Peacock Header Banner */}
      <header className="relative overflow-hidden bg-peacock-900 pb-16 pt-8 text-ivory-50">
        <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-marigold-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-rani-600/20 blur-3xl" />

        <div className="relative mx-auto max-w-3xl px-4">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marigold-500/20 ring-1 ring-marigold-400/50">
                <Sparkles className="h-4 w-4 text-marigold-400" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold leading-none">
                  {data.shop_name}
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-marigold-400">
                  Live Order Tracker
                </p>
              </div>
            </Link>

            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
            >
              {statusMeta.label}
            </span>
          </div>

          <div className="mt-7">
            <p className="text-xs uppercase tracking-[0.2em] text-ivory-300/80">
              Order Number
            </p>
            <h1 className="mt-1 font-mono-num text-3xl font-bold tracking-tight text-ivory-50 sm:text-4xl">
              {data.order_number}
            </h1>
            {data.event_name && (
              <p className="mt-1.5 font-display text-base text-marigold-300">
                {data.event_name}
              </p>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto -mt-10 max-w-3xl space-y-5 px-4">
        {/* Interactive Garment Bag / Parcel Timeline Visual Slot (Upgraded with 3D in Phase 5) */}
        {stageSlot ? (
          stageSlot
        ) : (
          <section className="overflow-hidden rounded-3xl border border-ivory-300 bg-white p-5 shadow-md shadow-peacock-950/5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-peacock-900">
                Costume Journey
              </span>
              <span className="font-mono-num">
                {status === "cancelled"
                  ? "Cancelled"
                  : `Step ${Math.max(1, currentIndex + 1)} of ${ORDER_TIMELINE_STEPS.length}`}
              </span>
            </div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-ivory-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-peacock-700 via-marigold-500 to-rani-600 transition-all duration-500"
                style={{
                  width:
                    status === "cancelled"
                      ? "100%"
                      : `${Math.round(((Math.max(0, currentIndex) + 1) / ORDER_TIMELINE_STEPS.length) * 100)}%`,
                }}
              />
            </div>
          </section>
        )}

        {/* Key Dates & Balance Strip */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border border-ivory-300 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-peacock-700">
              <Calendar className="h-4 w-4" />
              Schedule
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  {data.fulfillment_method === "delivery"
                    ? "Delivery Date"
                    : "Pickup Date"}
                </dt>
                <dd className="font-semibold text-peacock-900">
                  {formatDateDisplay(data.pickup_date)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Event Date</dt>
                <dd className="font-semibold text-peacock-900">
                  {formatDateDisplay(data.event_date)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Return By</dt>
                <dd className="font-semibold text-peacock-900">
                  {formatDateDisplay(data.return_date)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-3xl border border-ivory-300 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-marigold-600">
              <IndianRupee className="h-4 w-4" />
              Payment & Balance
            </div>
            <div className="mt-3">
              {balanceDue > 0 ? (
                <>
                  <p className="text-xs text-slate-500">Balance Due</p>
                  <p className="mt-0.5 font-mono-num text-3xl font-bold text-rani-700">
                    {formatINR(balanceDue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Payable at pickup / settlement (includes security deposit).
                  </p>
                </>
              ) : refundableDeposit > 0 ? (
                <>
                  <p className="text-xs text-slate-500">
                    Refundable Deposit Pending
                  </p>
                  <p className="mt-0.5 font-mono-num text-3xl font-bold text-amber-700">
                    {formatINR(refundableDeposit)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Refunded upon final wardrobe clearance.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500">Balance Due</p>
                  <p className="mt-0.5 font-mono-num text-3xl font-bold text-emerald-700">
                    ₹0
                  </p>
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    All dues settled. Thank you!
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Status Timeline */}
        <section className="rounded-3xl border border-ivory-300 bg-white p-6 shadow-xs">
          <h2 className="font-display text-xl font-semibold text-peacock-900">
            Status Timeline
          </h2>

          {status === "cancelled" ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">This order was cancelled.</p>
                <p className="text-xs text-rose-700">
                  Contact {data.shop_name} if you need to reschedule or rebook.
                </p>
              </div>
            </div>
          ) : (
            <ol className="mt-5 space-y-4">
              {ORDER_TIMELINE_STEPS.map((step, idx) => {
                const done = currentIndex >= idx;
                const active = currentIndex === idx;
                const ts = timelineTimestampByStatus.get(step.status);

                return (
                  <li key={step.status} className="flex items-start gap-3.5">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                          active
                            ? "border-marigold-500 bg-marigold-400 text-peacock-950 ring-4 ring-marigold-400/25"
                            : done
                              ? "border-peacock-900 bg-peacock-900 text-marigold-400"
                              : "border-ivory-300 bg-ivory-100 text-slate-400"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          idx + 1
                        )}
                      </div>
                      {idx < ORDER_TIMELINE_STEPS.length - 1 && (
                        <div
                          className={`mt-1 h-7 w-0.5 ${
                            currentIndex > idx ? "bg-peacock-800" : "bg-ivory-200"
                          }`}
                        />
                      )}
                    </div>
                    <div className="flex-1 pb-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            done ? "text-peacock-900" : "text-slate-400"
                          }`}
                        >
                          {step.label}
                        </p>
                        {ts && (
                          <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            {formatDateTimeDisplay(ts)}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 text-xs ${
                          done ? "text-slate-600" : "text-slate-400"
                        }`}
                      >
                        {step.customerDescription}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Costumes List (Zero PII) */}
        <section className="rounded-3xl border border-ivory-300 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-peacock-700" />
            <h2 className="font-display text-xl font-semibold text-peacock-900">
              Costumes in This Order
            </h2>
          </div>
          <div className="mt-4 divide-y divide-ivory-200">
            {(data.items ?? []).map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-peacock-900">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {getCategoryLabel(item.category)} · Size{" "}
                    {getSizeLabel(item.size)}
                  </p>
                </div>
                <span className="rounded-full bg-peacock-100 px-3 py-1 font-mono-num text-xs font-bold text-peacock-900">
                  Qty {item.quantity}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Contact Shop CTA */}
        <section className="rounded-3xl border border-peacock-800/15 bg-peacock-900 p-6 text-ivory-50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-xl font-semibold">
                Need Sizing Help or Pickup Timing?
              </h3>
              <p className="mt-1 text-xs text-ivory-200/80">
                Reach the {data.shop_name} desk directly — quote order{" "}
                <strong className="font-mono-num text-marigold-300">
                  {data.order_number}
                </strong>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {contactWhatsappUrl && (
                <a
                  href={contactWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-marigold-500 px-4 py-2.5 text-sm font-semibold text-peacock-950 transition hover:bg-marigold-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Shop
                </a>
              )}
              {contactTelUrl && (
                <a
                  href={contactTelUrl}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-ivory-50 transition hover:bg-white/15"
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
              )}
            </div>
          </div>

          {data.expires_at && (
            <p className="mt-4 border-t border-white/10 pt-3 text-[11px] text-ivory-300/70">
              For your privacy, this private tracking page will automatically
              expire on {formatDateDisplay(data.expires_at)}.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
