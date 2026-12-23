"use client";

import { motion } from "framer-motion";
import {
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Package,
  PackageCheck,
  PartyPopper,
  Phone,
  RotateCcw,
  ShieldCheck,
  Shirt,
  Sparkles,
  Truck,
  Wind,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  COSTUME_CATEGORIES,
  ORDER_STATUS_META,
  ORDER_TIMELINE_STEPS,
  formatDateDisplay,
  formatDateTimeDisplay,
  getCategoryLabel,
  getSizeLabel,
  todayISO,
} from "@/lib/constants";
import type { OrderStatus, PublicTrackingPayload } from "@/lib/types";
import { TrackingVisitBeacon } from "./TrackingVisitBeacon";

interface Props {
  token: string;
  data: PublicTrackingPayload;
  stageSlot?: React.ReactNode;
}

const STEP_ICONS: Record<OrderStatus, typeof Package> = {
  booked: CalendarCheck,
  packed: PackageCheck,
  delivered: PartyPopper,
  returned: RotateCcw,
  cleaned: Wind,
  closed: CheckCircle2,
  cancelled: XCircle,
};

function getDateBadge(isoDate: string | undefined): {
  label: string;
  tone: string;
} | null {
  if (!isoDate) return null;
  const today = todayISO();
  if (isoDate === today) {
    return {
      label: "Today",
      tone: "bg-marigold-100 text-peacock-950 border-marigold-400/60",
    };
  }
  const d1 = new Date(`${today}T00:00:00`).getTime();
  const d2 = new Date(`${isoDate}T00:00:00`).getTime();
  const diff = Math.round((d2 - d1) / 86400000);
  if (diff === 1) {
    return {
      label: "Tomorrow",
      tone: "bg-peacock-100 text-peacock-900 border-peacock-600/25",
    };
  }
  if (diff > 1 && diff <= 14) {
    return {
      label: `In ${diff} days`,
      tone: "bg-ivory-200 text-peacock-900 border-ivory-300",
    };
  }
  if (diff < 0) {
    return {
      label: "Passed",
      tone: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }
  return null;
}

export function TrackingPageClient({ token, data, stageSlot }: Props) {
  const [copiedOrderNo, setCopiedOrderNo] = useState(false);

  const contactWhatsappUrl = data.shop_whatsapp
    ? `https://wa.me/${data.shop_whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
        data.order_number
          ? `Namaste ${data.shop_name}, I have a question regarding order ${data.order_number}.`
          : `Namaste ${data.shop_name}, I need help with my costume rental order.`
      )}`
    : null;

  const contactTelUrl = data.shop_phone
    ? `tel:${data.shop_phone.replace(/[^+\d]/g, "")}`
    : null;

  if (data.state !== "ok") {
    const title =
      data.state === "expired"
        ? "This Tracking Pass Has Expired"
        : data.state === "revoked"
          ? "This Tracking Link Is No Longer Active"
          : "Order Tracking Link Not Found";
    const subtitle =
      data.state === "expired"
        ? "For customer privacy, order tracking links expire automatically 30 days after an order closes."
        : data.state === "revoked"
          ? "This link was replaced or revoked by the shop. Please ask Om Sai Fancy Dress for your updated WhatsApp link."
          : "Please check the tracking link shared on WhatsApp or contact Om Sai Fancy Dress for assistance.";

    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-peacock-900 px-4 py-12 text-center">
        <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-marigold-500/15 blur-3xl" />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-marigold-400/35 bg-ivory-50 p-8 shadow-2xl"
        >
          <div className="gold-trim-line absolute inset-x-0 top-0 h-[3px]" />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-peacock-900 text-marigold-400 shadow-md">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-rani-600">
            {data.shop_name}
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-peacock-900">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {subtitle}
          </p>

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
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-peacock-900/20 bg-white px-4 py-2.5 text-sm font-semibold text-peacock-900 hover:bg-ivory-100"
              >
                <Phone className="h-4 w-4" />
                Call Shop
              </a>
            )}
          </div>

          <Link
            href="/"
            className="mt-6 inline-block text-xs font-semibold text-peacock-700 hover:underline"
          >
            Visit {data.shop_name} →
          </Link>
        </motion.div>
      </div>
    );
  }

  const status = data.status!;
  const statusMeta = ORDER_STATUS_META[status];
  const currentIndex = ORDER_TIMELINE_STEPS.findIndex(
    (s) => s.status === status
  );
  const currentStep =
    currentIndex >= 0 ? ORDER_TIMELINE_STEPS[currentIndex] : null;
  const timelineTimestampByStatus = new Map(
    (data.timeline ?? []).map((t) => [t.status, t.at])
  );
  const totalCostumeUnits = (data.items ?? []).reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const pickupBadge = getDateBadge(data.pickup_date);
  const eventBadge = getDateBadge(data.event_date);
  const returnBadge = getDateBadge(data.return_date);

  async function copyOrderNumber() {
    if (!data.order_number) return;
    try {
      await navigator.clipboard.writeText(data.order_number);
      setCopiedOrderNo(true);
      setTimeout(() => setCopiedOrderNo(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-ivory-100 pb-20">
      {/* Client-side post-hydration visit logger (ignores bots & logged-in staff) */}
      <TrackingVisitBeacon token={token} />

      {/* Festive Peacock Show-Night Backstage Pass Header */}
      <header className="relative overflow-hidden bg-peacock-900 pb-20 pt-7 text-ivory-50">
        <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-65" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-marigold-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-rani-600/22 blur-3xl" />

        <div className="relative mx-auto max-w-3xl px-4">
          {/* Top Brand Bar */}
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marigold-500/20 ring-1 ring-marigold-400/60">
                <Sparkles className="h-4 w-4 text-marigold-300" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold leading-none tracking-tight text-ivory-50">
                  {data.shop_name}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-marigold-300">
                  Live Wardrobe Pass
                </p>
              </div>
            </Link>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold shadow-sm ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {statusMeta.label}
            </span>
          </div>

          {/* Order Headline + Current Stage Highlight */}
          <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-marigold-300/85">
                Order Number
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h1 className="font-mono-num text-3xl font-bold tracking-tight text-ivory-50 sm:text-4xl">
                  {data.order_number}
                </h1>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  aria-label="Copy order number"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-ivory-100 transition hover:bg-white/20"
                >
                  {copiedOrderNo ? (
                    <>
                      <Check className="h-3 w-3 text-marigold-300" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 text-marigold-300" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              {data.event_name && (
                <p className="mt-1.5 font-display text-lg italic text-marigold-200">
                  {data.event_name}
                </p>
              )}
            </div>

            {currentStep && (
              <div className="max-w-xs rounded-2xl border border-marigold-400/30 bg-peacock-950/65 px-4 py-3 text-xs backdrop-blur-md">
                <p className="font-semibold text-marigold-300">
                  Current Status
                </p>
                <p className="mt-0.5 leading-relaxed text-ivory-200/90">
                  {currentStep.customerDescription}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="gold-trim-line absolute inset-x-0 bottom-0 h-[3px]" />
      </header>

      <main className="relative z-10 mx-auto -mt-12 max-w-3xl space-y-5 px-4">
        {/* Interactive 3D Garment Bag / Parcel Timeline Stage */}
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
          </section>
        )}

        {/* Schedule Card (Full-Width 3-Column Theatrical Date Tiles) */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-ivory-300 bg-white p-5 shadow-sm shadow-peacock-950/5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-peacock-700">
              <Calendar className="h-4 w-4 text-marigold-600" />
              Key Show Dates
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-peacock-100/75 px-3 py-1 text-[11px] font-semibold text-peacock-900">
              <Truck className="h-3 w-3 text-peacock-700" />
              {data.fulfillment_method === "delivery"
                ? "Doorstep Delivery"
                : "Shop Counter Pickup"}
            </span>
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                label:
                  data.fulfillment_method === "delivery"
                    ? "Delivery Date"
                    : "Pickup Date",
                value: data.pickup_date,
                badge: pickupBadge,
                accent: "border-t-peacock-700",
              },
              {
                label: "Show / Event Date",
                value: data.event_date,
                badge: eventBadge,
                accent: "border-t-marigold-500",
              },
              {
                label: "Return By",
                value: data.return_date,
                badge: returnBadge,
                accent: "border-t-rani-600",
              },
            ].map((tile) => (
              <div
                key={tile.label}
                className={`rounded-2xl border border-ivory-200 border-t-[3px] ${tile.accent} bg-ivory-50/75 px-4 py-3.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[11px] font-medium text-slate-500">
                    {tile.label}
                  </dt>
                  {tile.badge && (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tile.badge.tone}`}
                    >
                      {tile.badge.label}
                    </span>
                  )}
                </div>
                <dd className="mt-1.5 font-display text-lg font-semibold text-peacock-900">
                  {formatDateDisplay(tile.value)}
                </dd>
              </div>
            ))}
          </dl>
        </motion.section>

        {/* Status Timeline */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="rounded-3xl border border-ivory-300 bg-white p-6 shadow-sm shadow-peacock-950/5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-peacock-900">
              Status Timeline
            </h2>
            {status !== "cancelled" && (
              <span className="text-xs font-medium text-slate-500">
                {Math.max(1, currentIndex + 1)} of {ORDER_TIMELINE_STEPS.length}{" "}
                completed
              </span>
            )}
          </div>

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
            <ol className="mt-5 space-y-2.5">
              {ORDER_TIMELINE_STEPS.map((step, idx) => {
                const done = currentIndex >= idx;
                const active = currentIndex === idx;
                const ts = timelineTimestampByStatus.get(step.status);
                const StepIcon = STEP_ICONS[step.status];

                return (
                  <li key={step.status} className="relative flex items-start gap-3.5">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border transition ${
                          active
                            ? "border-marigold-500 bg-marigold-400 text-peacock-950 shadow-md shadow-marigold-400/30 ring-4 ring-marigold-400/20"
                            : done
                              ? "border-peacock-900 bg-peacock-900 text-marigold-300"
                              : "border-ivory-300 bg-ivory-100 text-slate-400"
                        }`}
                      >
                        <StepIcon className="h-4 w-4" />
                      </div>
                      {idx < ORDER_TIMELINE_STEPS.length - 1 && (
                        <div
                          className={`my-1 h-7 w-0.5 rounded-full ${
                            currentIndex > idx
                              ? "bg-gradient-to-b from-peacock-900 to-marigold-500"
                              : "bg-ivory-200"
                          }`}
                        />
                      )}
                    </div>

                    <div
                      className={`flex-1 rounded-2xl px-3.5 py-2.5 transition ${
                        active
                          ? "border border-marigold-400/50 bg-marigold-100/45"
                          : "bg-transparent"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              active
                                ? "text-peacock-950"
                                : done
                                  ? "text-peacock-900"
                                  : "text-slate-400"
                            }`}
                          >
                            {step.label}
                          </p>
                          {active && (
                            <span className="rounded-full bg-peacock-900 px-2 py-0.5 text-[10px] font-semibold text-marigold-300">
                              Now
                            </span>
                          )}
                        </div>
                        {ts && (
                          <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-slate-500">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {formatDateTimeDisplay(ts)}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 text-xs leading-relaxed ${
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
        </motion.section>

        {/* Costumes List (Zero PII, Zero Financial Fields) */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="rounded-3xl border border-ivory-300 bg-white p-6 shadow-sm shadow-peacock-950/5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-peacock-700" />
              <h2 className="font-display text-xl font-semibold text-peacock-900">
                Costumes in This Order
              </h2>
            </div>
            <span className="rounded-full bg-ivory-200 px-3 py-1 font-mono-num text-xs font-bold text-peacock-900">
              {totalCostumeUnits}{" "}
              {totalCostumeUnits === 1 ? "Costume" : "Costumes"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {data.groups && data.groups.length > 0 ? (
              <>
                {data.groups.map((grp) => {
                  const grpItems = (data.items ?? []).filter(
                    (i) => i.group_id === grp.id
                  );
                  const grpMeta = ORDER_STATUS_META[grp.status] ?? statusMeta;
                  return (
                    <div
                      key={grp.id}
                      className="overflow-hidden rounded-2xl border border-ivory-200 bg-ivory-50/60"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-ivory-200 bg-ivory-100/70 px-4 py-2.5">
                        <p className="font-display text-sm font-semibold text-peacock-900">
                          {grp.group_name}
                        </p>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${grpMeta.bg} ${grpMeta.text} ${grpMeta.border}`}
                        >
                          {grpMeta.label}
                        </span>
                      </div>
                      <div className="space-y-2 p-3">
                        {grpItems.map((item, idx) => {
                          const catAccent =
                            COSTUME_CATEGORIES.find(
                              (c) => c.value === item.category
                            )?.accent ?? "#114B5F";
                          return (
                            <div
                              key={`${grp.id}-${item.name}-${idx}`}
                              className="flex items-center justify-between gap-3 rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ivory-50"
                                  style={{ backgroundColor: catAccent }}
                                >
                                  <Shirt className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-peacock-900">
                                    {item.name}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="rounded-full bg-ivory-50 px-2 py-0.5 font-medium text-peacock-900 ring-1 ring-ivory-300">
                                      Size: {getSizeLabel(item.size)}
                                    </span>
                                    {item.is_packed && (
                                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                        <Check className="h-2.5 w-2.5" />
                                        Packed
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <span className="shrink-0 rounded-xl bg-peacock-900 px-3 py-1 font-mono-num text-xs font-bold text-marigold-300">
                                × {item.quantity}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {(data.items ?? []).filter((i) => !i.group_id).length > 0 && (
                  <div className="space-y-2">
                    {(data.items ?? [])
                      .filter((i) => !i.group_id)
                      .map((item, idx) => {
                        const catAccent =
                          COSTUME_CATEGORIES.find(
                            (c) => c.value === item.category
                          )?.accent ?? "#114B5F";
                        return (
                          <div
                            key={`ungrouped-${item.name}-${idx}`}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-ivory-200 bg-ivory-50/70 px-4 py-3.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ivory-50 shadow-xs"
                                style={{ backgroundColor: catAccent }}
                              >
                                <Shirt className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-peacock-900">
                                  {item.name}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-slate-600 ring-1 ring-ivory-300">
                                    {getCategoryLabel(item.category)}
                                  </span>
                                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-peacock-900 ring-1 ring-ivory-300">
                                    Size: {getSizeLabel(item.size)}
                                  </span>
                                  {item.is_packed && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                      <Check className="h-2.5 w-2.5" />
                                      Packed
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-xl bg-peacock-900 px-3 py-1.5 font-mono-num text-xs font-bold text-marigold-300">
                              × {item.quantity}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </>
            ) : (
              (data.items ?? []).map((item, idx) => {
                const catAccent =
                  COSTUME_CATEGORIES.find((c) => c.value === item.category)
                    ?.accent ?? "#114B5F";
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-ivory-200 bg-ivory-50/70 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ivory-50 shadow-xs"
                        style={{ backgroundColor: catAccent }}
                      >
                        <Shirt className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-peacock-900">
                          {item.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-slate-600 ring-1 ring-ivory-300">
                            {getCategoryLabel(item.category)}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-peacock-900 ring-1 ring-ivory-300">
                            Size: {getSizeLabel(item.size)}
                          </span>
                          {item.is_packed && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <Check className="h-2.5 w-2.5" />
                              Packed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-xl bg-peacock-900 px-3 py-1.5 font-mono-num text-xs font-bold text-marigold-300">
                      × {item.quantity}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </motion.section>

        {/* Contact Shop CTA */}
        <section className="relative overflow-hidden rounded-3xl border border-marigold-400/25 bg-peacock-900 p-6 text-ivory-50 shadow-lg">
          <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-45" />
          <div className="pointer-events-none absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-rani-600/25 blur-3xl" />

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-xl font-semibold">
                Need Sizing Help or Pickup Timing?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ivory-200/85">
                Message the {data.shop_name} desk directly and mention order{" "}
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
                  className="inline-flex items-center gap-2 rounded-xl bg-marigold-500 px-4 py-2.5 text-sm font-semibold text-peacock-950 shadow-md shadow-marigold-500/25 transition hover:bg-marigold-400"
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

          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-ivory-300/75">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-marigold-400" />
              Private tracking pass · Personal details are never shown publicly
            </span>
            {data.expires_at && (
              <span>Expires {formatDateDisplay(data.expires_at)}</span>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
