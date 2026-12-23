"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FolderPlus,
  IndianRupee,
  Link2,
  MessageCircle,
  PackageCheck,
  Printer,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Monitor,
  Tablet,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ORDER_STATUS_META,
  ORDER_TIMELINE_STEPS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  daysOverdue,
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  getCategoryLabel,
  getNextAllowedStatuses,
  getSizeLabel,
  isOrderOverdue,
} from "@/lib/constants";
import { buildWhatsAppShareUrl } from "@/lib/security";
import type {
  AppRole,
  OrderDetail,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentType,
  ShopSettings,
} from "@/lib/types";

interface Props {
  initialOrder: OrderDetail;
  userRole: AppRole;
  appBaseUrl: string;
  shopSettings: ShopSettings;
}

export function OrderDetailClient({
  initialOrder,
  userRole,
  appBaseUrl,
  shopSettings,
}: Props) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail>(initialOrder);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Status note & Return Inspection Modal
  const [statusNote, setStatusNote] = useState("");
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const overdueDays = daysOverdue(order.return_date);
  const [retLateFee, setRetLateFee] = useState(
    overdueDays > 0 ? overdueDays * shopSettings.default_daily_late_fee : 0
  );
  const [retDamageCharge, setRetDamageCharge] = useState(0);
  const [retDepositRefund, setRetDepositRefund] = useState(0);
  const [retRefundMethod, setRetRefundMethod] = useState<PaymentMethod>("cash");
  const [retItems, setRetItems] = useState<
    Record<string, { returned: number; damaged: number; lost: number }>
  >(() =>
    Object.fromEntries(
      initialOrder.items.map((it) => [
        it.id,
        { returned: it.quantity, damaged: 0, lost: 0 },
      ])
    )
  );

  // Payment form
  const [payType, setPayType] = useState<PaymentType>("balance");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [payNote, setPayNote] = useState("");

  // Quick Add Teacher / Dance Group inline panel
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [newGroupNotes, setNewGroupNotes] = useState("");
  const [itemBusyId, setItemBusyId] = useState<string | null>(null);
  const [groupBusyId, setGroupBusyId] = useState<string | null>(null);

  // Inline editable School Delivery Charges
  const [editingDelivery, setEditingDelivery] = useState(false);
  const [deliveryDraft, setDeliveryDraft] = useState(
    String(initialOrder.delivery_charge ?? 0)
  );
  const [savingDelivery, setSavingDelivery] = useState(false);

  // Delete Order confirmation modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(false);

  const isOwner = userRole === "owner";
  const isSchool = order.customer_type === "school";
  const canDeleteOrder =
    isOwner || ["booked", "cancelled"].includes(order.status);
  const canEditOrder = !["returned", "cleaned", "closed", "cancelled"].includes(
    order.status
  );
  const canTogglePacking = ![
    "returned",
    "cleaned",
    "closed",
    "cancelled",
  ].includes(order.status);
  const nextStatuses = getNextAllowedStatuses(order.status, isOwner);
  const overdue = isOrderOverdue(order);
  const statusMeta = ORDER_STATUS_META[order.status];

  const packedLinesCount = order.items.filter((i) => i.is_packed).length;
  const totalLinesCount = order.items.length;
  const packedPercent =
    totalLinesCount > 0
      ? Math.round((packedLinesCount / totalLinesCount) * 100)
      : 0;
  const deliveryChargeValue = Number(order.delivery_charge ?? 0);
  const showDeposit = !isSchool || order.deposit_required > 0;
  const grandTotal =
    Number(order.total_rent) +
    deliveryChargeValue +
    (showDeposit ? Number(order.deposit_required) : 0);

  const activeLink =
    order.tracking_link && order.tracking_link.is_active
      ? order.tracking_link
      : null;
  const trackingUrl = activeLink ? `${appBaseUrl}/track/${activeLink.token}` : null;
  const whatsappUrl = trackingUrl
    ? buildWhatsAppShareUrl(
        order.customer_phone,
        order.order_number,
        trackingUrl,
        formatDateDisplay(order.pickup_date)
      )
    : null;

  async function runTransition(
    toStatus: OrderStatus,
    extra?: Record<string, unknown>
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to_status: toStatus,
          note: statusNote || undefined,
          ...extra,
        }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to update order status.",
        });
      } else {
        setOrder(data.order);
        setStatusNote("");
        setReturnModalOpen(false);
        setFeedback({
          type: "ok",
          text: `Order updated to ${ORDER_STATUS_META[toStatus].label}.`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!amount || amount <= 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_type: payType,
          amount,
          method: payMethod,
          reference_note: payNote || undefined,
        }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not record entry.",
        });
      } else {
        setOrder(data.order);
        setPayAmount("");
        setPayNote("");
        setFeedback({
          type: "ok",
          text: `Recorded ${PAYMENT_TYPE_LABELS[payType]} of ${formatINR(amount)}.`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTrackingAction(action: "revoke" | "regenerate") {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/tracking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Tracking action failed.",
        });
      } else {
        setOrder(data.order);
        setFeedback({
          type: "ok",
          text:
            action === "revoke"
              ? "Public tracking link revoked."
              : "Generated a fresh secret tracking link and revoked the previous one.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function copyTrackingLink() {
    if (!trackingUrl) return;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: "ok", text: `Link: ${trackingUrl}` });
    }
  }

  async function handleToggleItemPacked(item: OrderItem) {
    setItemBusyId(item.id);
    setFeedback(null);
    try {
      const nextPacked = !item.is_packed;
      const res = await fetch(
        `/api/admin/orders/${order.id}/items/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ is_packed: nextPacked }),
        }
      );
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not update dress packing status.",
        });
      } else {
        setOrder(data.order);
      }
    } finally {
      setItemBusyId(null);
    }
  }

  async function handleMoveItemGroup(itemId: string, groupId: string | null) {
    setItemBusyId(itemId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group_id: groupId, update_group: true }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not reassign group.",
        });
      } else {
        setOrder(data.order);
      }
    } finally {
      setItemBusyId(null);
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group_name: newGroupName.trim(),
          teacher_name: newTeacherName.trim() || null,
          notes: newGroupNotes.trim() || null,
        }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not add group.",
        });
      } else {
        setOrder(data.order);
        setNewGroupName("");
        setNewTeacherName("");
        setNewGroupNotes("");
        setShowAddGroup(false);
        setFeedback({
          type: "ok",
          text: "Added new teacher / dance group.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateGroupStatus(groupId: string, status: OrderStatus) {
    setGroupBusyId(groupId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${order.id}/groups/${groupId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not update group status.",
        });
      } else {
        setOrder(data.order);
        setFeedback({
          type: "ok",
          text: `Group updated to ${ORDER_STATUS_META[status].label}.`,
        });
      }
    } finally {
      setGroupBusyId(null);
    }
  }

  async function handleDeleteGroup(groupId: string) {
    setGroupBusyId(groupId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${order.id}/groups/${groupId}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not remove group.",
        });
      } else {
        setOrder(data.order);
      }
    } finally {
      setGroupBusyId(null);
    }
  }

  async function handleSaveDeliveryCharge(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.max(0, Number(deliveryDraft) || 0);
    setSavingDelivery(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/delivery-charge`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delivery_charge: amount }),
      });
      const data = (await res.json()) as { order?: OrderDetail; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({
          type: "err",
          text: data.error || "Could not update delivery charge.",
        });
      } else {
        setOrder(data.order);
        setDeliveryDraft(String(data.order.delivery_charge ?? 0));
        setEditingDelivery(false);
        setFeedback({
          type: "ok",
          text: `Delivery charge updated to ${formatINR(amount)}.`,
        });
      }
    } finally {
      setSavingDelivery(false);
    }
  }

  async function handleDeleteOrder() {
    setDeletingOrder(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) {
        setDeleteModalOpen(false);
        setFeedback({
          type: "err",
          text: data.error || "Could not delete order.",
        });
        setDeletingOrder(false);
        return;
      }
      router.push("/admin/orders");
      router.refresh();
    } catch {
      setDeleteModalOpen(false);
      setFeedback({ type: "err", text: "Network error deleting order." });
      setDeletingOrder(false);
    }
  }

  function renderCostumeRow(item: OrderItem) {
    const isItemBusy = itemBusyId === item.id;
    const itemMeta = ORDER_STATUS_META[item.item_status ?? order.status];
    return (
      <div
        key={item.id}
        className={`flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between ${
          item.is_packed ? "bg-emerald-50/35 -mx-2 px-2 rounded-xl" : ""
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          {canTogglePacking && (
            <button
              type="button"
              disabled={isItemBusy}
              onClick={() => handleToggleItemPacked(item)}
              aria-label={
                item.is_packed
                  ? `Unmark ${item.costume_name_snapshot} as packed`
                  : `Mark ${item.costume_name_snapshot} as packed`
              }
              className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                item.is_packed
                  ? "border-emerald-300 bg-emerald-600 text-white shadow-2xs"
                  : "border-ivory-300 bg-white text-peacock-900 hover:border-peacock-700 hover:bg-ivory-50"
              }`}
            >
              <Check className="h-3 w-3" />
              {isItemBusy ? "..." : item.is_packed ? "Packed" : "Pack"}
            </button>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-semibold text-peacock-900">
                {item.costume_name_snapshot}
              </p>
              {item.rate_type === "purchase" && (
                <span className="rounded bg-rani-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rani-700">
                  Purchase
                </span>
              )}
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${itemMeta.bg} ${itemMeta.text} ${itemMeta.border}`}
              >
                {itemMeta.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {getCategoryLabel(item.category_snapshot)} · Size{" "}
              <strong className="text-peacock-900">
                {getSizeLabel(item.size_snapshot, item.size_label)}
              </strong>{" "}
              · Qty{" "}
              <strong className="font-mono-num text-peacock-900">
                {item.quantity}
              </strong>
            </p>
            {(item.damaged_quantity > 0 || item.lost_quantity > 0) && (
              <p className="mt-0.5 text-xs font-semibold text-rose-700">
                Inspection: {item.returned_quantity} returned ·{" "}
                {item.damaged_quantity} damaged · {item.lost_quantity} lost
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end">
          <div className="text-right font-mono-num text-xs">
            <p className="font-semibold text-peacock-900">
              {item.rate_type === "purchase" ? "Buy " : "Rent "}
              {formatINR(item.line_rent_total)}
            </p>
            {showDeposit && item.line_deposit_total > 0 && (
              <p className="text-slate-500">
                Dep {formatINR(item.line_deposit_total)}
              </p>
            )}
          </div>

          {order.groups && order.groups.length > 0 && canEditOrder && (
            <select
              aria-label="Assign to teacher or dance group"
              disabled={isItemBusy}
              value={item.group_id ?? ""}
              onChange={(e) =>
                handleMoveItemGroup(item.id, e.target.value || null)
              }
              className="rounded-lg border border-ivory-300 bg-ivory-50 px-2 py-1 text-[11px] text-peacock-900"
            >
              <option value="">Ungrouped</option>
              {order.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.group_name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    );
  }

  const currentStepIndex = ORDER_TIMELINE_STEPS.findIndex(
    (s) => s.status === order.status
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canEditOrder && (
            <Link
              href={`/admin/orders/${order.id}/edit`}
              className="inline-flex items-center gap-2 rounded-xl bg-peacock-900 px-4 py-2 text-xs font-semibold text-ivory-50 shadow-2xs transition hover:bg-peacock-800"
            >
              <Edit3 className="h-3.5 w-3.5 text-marigold-300" />
              Edit Order (Dates / Qty / Dresses)
            </Link>
          )}
          <Link
            href={`/admin/orders/${order.id}/invoice`}
            target="_blank"
            className="inline-flex items-center gap-2 rounded-xl border border-peacock-900/20 bg-white px-4 py-2 text-xs font-semibold text-peacock-900 shadow-2xs transition hover:bg-ivory-50"
          >
            <Printer className="h-4 w-4 text-peacock-700" />
            Printable Invoice
          </Link>
          {canDeleteOrder && (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Order
            </button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <section className="rounded-3xl border border-ivory-300 bg-white p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-sm font-bold text-peacock-900">
                {order.order_number}
              </span>
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
              >
                {statusMeta.label}
              </span>
              <span className="rounded-full bg-ivory-200 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-peacock-900">
                {order.customer_type}
              </span>
              {overdue && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {overdueDays} day(s) overdue
                </span>
              )}
            </div>
            <h2 className="mt-2 font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
              {order.organization_name || order.customer_name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {order.organization_name ? `Contact: ${order.customer_name} · ` : ""}
              {order.customer_phone}
              {order.event_name ? ` · ${order.event_name}` : ""}
            </p>
            {order.customer_address && (
              <p className="mt-0.5 text-xs text-slate-500">
                Address (Private): {order.customer_address}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-ivory-200 bg-ivory-50 p-3.5 text-center text-xs">
            <div>
              <p className="text-slate-400">Pickup</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.pickup_date)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Event</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.event_date)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Return</p>
              <p className="mt-0.5 font-semibold text-peacock-900">
                {formatDateDisplay(order.return_date)}
              </p>
            </div>
          </div>
        </div>

        {/* 6-Step Progress Bar */}
        {order.status !== "cancelled" && (
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-6">
            {ORDER_TIMELINE_STEPS.map((step, idx) => {
              const completed = currentStepIndex >= idx;
              const active = currentStepIndex === idx;
              return (
                <div
                  key={step.status}
                  className={`rounded-xl border px-3 py-2 text-xs transition ${
                    active
                      ? "border-marigold-500 bg-marigold-100/70 font-bold text-peacock-950"
                      : completed
                        ? "border-emerald-200 bg-emerald-50/70 font-semibold text-emerald-900"
                        : "border-ivory-200 bg-ivory-50 text-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                        completed
                          ? "bg-peacock-900 text-marigold-400"
                          : "bg-ivory-200 text-slate-500"
                      }`}
                    >
                      {completed ? "✓" : idx + 1}
                    </span>
                    <span className="truncate">{step.shortLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.text}
          </div>
        )}

        {/* Next Status Actions */}
        {nextStatuses.length > 0 && (
          <div className="mt-5 flex flex-col gap-3 border-t border-ivory-200 pt-4 sm:flex-row sm:items-center">
            <input
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional internal status note (never visible to customers)..."
              className="flex-1 rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-xs outline-none focus:border-peacock-700 focus:bg-white"
            />
            <div className="flex flex-wrap gap-2">
              {nextStatuses
                .filter((s) => s !== "cancelled")
                .map((next) => (
                  <button
                    key={next}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (next === "returned") {
                        setReturnModalOpen(true);
                      } else {
                        runTransition(next);
                      }
                    }}
                    className="rounded-xl bg-peacock-900 px-4 py-2 text-xs font-semibold text-ivory-50 transition hover:bg-peacock-800 disabled:opacity-60"
                  >
                    Move to {ORDER_STATUS_META[next].label} →
                  </button>
                ))}
              {nextStatuses.includes("cancelled") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runTransition("cancelled")}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  Cancel Order
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Items, Private Notes, History */}
        <div className="space-y-6 lg:col-span-7">
          {/* Costumes List with Individual Packed Toggles & Teacher/Dance Groups */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Costumes & Packing ({order.items.reduce((s, i) => s + i.quantity, 0)}{" "}
                  units)
                </h3>
                <p className="text-xs text-slate-500">
                  Toggle <strong className="text-peacock-900">Pack</strong> on
                  individual dresses or track status group-wise.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-mono-num text-xs font-bold text-emerald-800">
                  <PackageCheck className="h-3.5 w-3.5" />
                  {packedLinesCount} / {totalLinesCount} packed ({packedPercent}%)
                </span>

                {isSchool && canEditOrder && (
                  <button
                    type="button"
                    onClick={() => setShowAddGroup((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl border border-peacock-700/25 bg-peacock-100/40 px-3 py-1.5 text-xs font-semibold text-peacock-900 hover:bg-peacock-100"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-peacock-700" />
                    + Add Group
                  </button>
                )}
              </div>
            </div>

            {/* Packing Progress Bar */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ivory-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-peacock-800 to-emerald-500 transition-all duration-300"
                style={{ width: `${packedPercent}%` }}
              />
            </div>

            {order.status === "booked" &&
              totalLinesCount > 0 &&
              packedLinesCount === totalLinesCount && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
                  <span className="font-semibold">
                    All {totalLinesCount} costume lines are packed!
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runTransition("packed")}
                    className="rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-800"
                  >
                    Mark Entire Order Packed →
                  </button>
                </div>
              )}

            {/* Quick Add Group Form */}
            {showAddGroup && (
              <form
                onSubmit={handleCreateGroup}
                className="mt-4 space-y-2.5 rounded-2xl border border-peacock-700/20 bg-ivory-50 p-3.5"
              >
                <p className="text-xs font-semibold text-peacock-900">
                  New Teacher / Dance Group
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Dance / Group name (e.g. Garba Group A)"
                    className="rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs outline-none focus:border-peacock-700"
                  />
                  <input
                    value={newTeacherName}
                    onChange={(e) => setNewTeacherName(e.target.value)}
                    placeholder="Teacher name (optional)"
                    className="rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs outline-none focus:border-peacock-700"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={newGroupNotes}
                    onChange={(e) => setNewGroupNotes(e.target.value)}
                    placeholder="Optional internal group note..."
                    className="flex-1 rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs outline-none focus:border-peacock-700"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-peacock-900 px-3.5 py-2 text-xs font-semibold text-ivory-50 hover:bg-peacock-800"
                  >
                    Create
                  </button>
                </div>
              </form>
            )}

            {/* Group-Wise Costume Cards */}
            {order.groups && order.groups.length > 0 ? (
              <div className="mt-4 space-y-4">
                {order.groups.map((grp) => {
                  const grpItems = order.items.filter(
                    (i) => i.group_id === grp.id
                  );
                  const grpPacked = grpItems.filter((i) => i.is_packed).length;
                  const grpMeta = ORDER_STATUS_META[grp.status];
                  const isGrpBusy = groupBusyId === grp.id;
                  return (
                    <div
                      key={grp.id}
                      className="overflow-hidden rounded-2xl border border-ivory-300 bg-ivory-50/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-200 bg-ivory-100/70 px-4 py-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Users className="h-4 w-4 text-peacock-700" />
                            <span className="font-display text-sm font-semibold text-peacock-900">
                              {grp.group_name}
                            </span>
                            {grp.teacher_name && (
                              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-ivory-300">
                                {grp.teacher_name}
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${grpMeta.bg} ${grpMeta.text} ${grpMeta.border}`}
                            >
                              {grpMeta.label}
                            </span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              ({grpPacked}/{grpItems.length} packed)
                            </span>
                          </div>
                          {grp.notes && (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {grp.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`Status for ${grp.group_name}`}
                            disabled={isGrpBusy}
                            value={grp.status}
                            onChange={(e) =>
                              handleUpdateGroupStatus(
                                grp.id,
                                e.target.value as OrderStatus
                              )
                            }
                            className="rounded-lg border border-ivory-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-peacock-900"
                          >
                            <option value="booked">Booked</option>
                            <option value="packed">Packed</option>
                            <option value="delivered">Delivered</option>
                            <option value="returned">Returned</option>
                            <option value="cleaned">Cleaned</option>
                            <option value="closed">Closed</option>
                          </select>

                          {grp.status === "booked" && (
                            <button
                              type="button"
                              disabled={isGrpBusy}
                              onClick={() =>
                                handleUpdateGroupStatus(grp.id, "packed")
                              }
                              className="rounded-lg bg-peacock-900 px-2.5 py-1 text-[11px] font-semibold text-marigold-300 hover:bg-peacock-800"
                            >
                              Pack All
                            </button>
                          )}

                          {canEditOrder && (
                            <button
                              type="button"
                              disabled={isGrpBusy}
                              onClick={() => handleDeleteGroup(grp.id)}
                              title="Remove group (keeps costumes in order)"
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="divide-y divide-ivory-200 px-4 py-1">
                        {grpItems.length === 0 ? (
                          <p className="py-3 text-xs text-slate-500">
                            No costumes assigned to this group yet. Use the group
                            dropdown on any costume below or click Edit Order.
                          </p>
                        ) : (
                          grpItems.map((item) => renderCostumeRow(item))
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Ungrouped items if any exist alongside groups */}
                {order.items.some((i) => !i.group_id) && (
                  <div className="overflow-hidden rounded-2xl border border-ivory-200 bg-white">
                    <div className="border-b border-ivory-200 bg-ivory-50 px-4 py-2 text-xs font-semibold text-slate-500">
                      General / Ungrouped Costumes
                    </div>
                    <div className="divide-y divide-ivory-200 px-4 py-1">
                      {order.items
                        .filter((i) => !i.group_id)
                        .map((item) => renderCostumeRow(item))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 divide-y divide-ivory-200">
                {order.items.map((item) => renderCostumeRow(item))}
              </div>
            )}
          </section>

          {/* Private Internal Notes & Student Roster */}
          {(order.student_names || order.internal_notes) && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                Internal Staff Info (Never Shown on Public Tracking Link)
              </p>
              {order.student_names && (
                <div className="mt-2">
                  <p className="text-xs font-semibold text-peacock-900">
                    Student Roster
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-xs text-slate-700">
                    {order.student_names}
                  </p>
                </div>
              )}
              {order.internal_notes && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-peacock-900">
                    Staff Notes
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-xs text-slate-700">
                    {order.internal_notes}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Status History */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              Order Activity Timeline
            </h3>
            <div className="mt-4 space-y-3">
              {order.history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-3 border-l-2 border-peacock-700/30 pl-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-peacock-900">
                      {ORDER_STATUS_META[h.to_status].label}
                    </p>
                    {h.note && <p className="text-slate-600">{h.note}</p>}
                    <p className="text-[11px] text-slate-400">
                      by {h.changed_by_name || "Staff"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-num text-[11px] text-slate-400">
                    {formatDateTimeDisplay(h.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Tracking Link Card + Financial Ledger */}
        <div className="space-y-6 lg:col-span-5">
          {/* Public Tracking Link & Visit Analytics */}
          <section className="rounded-2xl border border-peacock-700/25 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-peacock-700" />
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Public Tracking Link
                </h3>
              </div>
              {activeLink ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Active
                </span>
              ) : (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                  Revoked
                </span>
              )}
            </div>

            {trackingUrl && activeLink ? (
              <>
                <div className="mt-3 rounded-xl border border-ivory-200 bg-ivory-50 p-2.5 font-mono-num text-[11px] break-all text-peacock-900">
                  {trackingUrl}
                </div>

                {activeLink.expires_at && (
                  <p className="mt-2 text-[11px] text-amber-800">
                    Auto-expires 30 days after closing:{" "}
                    <strong>{formatDateDisplay(activeLink.expires_at)}</strong>
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copyTrackingLink}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-peacock-900 px-3 py-2 text-xs font-semibold text-ivory-50 transition hover:bg-peacock-800"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-marigold-400" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>

                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send on WhatsApp
                    </a>
                  )}

                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Preview public tracking page (staff views are not counted)"
                    className="inline-flex items-center justify-center rounded-xl border border-ivory-300 px-3 py-2 text-xs font-semibold text-peacock-900 hover:bg-ivory-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </>
            ) : (
              <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">
                This order&apos;s tracking link has been revoked.{" "}
                {isOwner
                  ? "Generate a new link below to share again."
                  : "Ask the Owner to generate a new link."}
              </p>
            )}

            {/* Visit Stats */}
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-ivory-200 bg-ivory-50/70 p-3 text-center">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  First Opened
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-peacock-900">
                  {formatDateTimeDisplay(order.tracking_link?.first_opened_at)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  Last Opened
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-peacock-900">
                  {formatDateTimeDisplay(order.tracking_link?.last_opened_at)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  Total Views
                </p>
                <p className="mt-0.5 flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-rani-700">
                  <Eye className="h-3.5 w-3.5" />
                  {order.tracking_link?.total_views ?? 0}
                </p>
              </div>
            </div>

            {order.tracking_visits.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500">
                  Recent Customer Visits (Bots & Staff Excluded)
                </p>
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {order.tracking_visits.slice(0, 8).map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg bg-ivory-50 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium capitalize text-peacock-900">
                        {v.device_type === "mobile" ? (
                          <Smartphone className="h-3 w-3 text-peacock-700" />
                        ) : v.device_type === "tablet" ? (
                          <Tablet className="h-3 w-3 text-peacock-700" />
                        ) : (
                          <Monitor className="h-3 w-3 text-peacock-700" />
                        )}
                        {v.device_type}
                        {v.browser_family ? ` · ${v.browser_family}` : ""}
                        {v.is_first_open && (
                          <span className="rounded bg-marigold-100 px-1 text-[10px] font-bold text-peacock-900">
                            First
                          </span>
                        )}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {formatDateTimeDisplay(v.visited_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Owner-only Revoke & Regenerate Controls */}
            {isOwner && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-ivory-200 pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTrackingAction("regenerate")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-ivory-300 bg-white px-3 py-1.5 text-xs font-semibold text-peacock-900 hover:bg-ivory-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate Link
                </button>
                {activeLink && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTrackingAction("revoke")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Revoke Link
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Financial Settlement Card */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-marigold-600" />
              <h3 className="font-display text-lg font-semibold text-peacock-900">
                Financial Summary
              </h3>
            </div>

            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal Rent / Purchase</dt>
                <dd className="font-mono-num font-medium">
                  {formatINR(order.subtotal_rent)}
                </dd>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd className="font-mono-num">
                    −{formatINR(order.discount_amount)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Rent / Net Charges</dt>
                <dd className="font-mono-num font-semibold text-peacock-900">
                  {formatINR(order.total_rent)}
                </dd>
              </div>
              {(isSchool || deliveryChargeValue > 0) && (
                <div className="rounded-xl border border-ivory-200 bg-ivory-50/80 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-medium text-peacock-900">
                      Delivery Charges {isSchool ? "(School)" : ""}
                    </dt>
                    {!editingDelivery ? (
                      <div className="flex items-center gap-2">
                        <dd className="font-mono-num font-semibold text-peacock-900">
                          {formatINR(deliveryChargeValue)}
                        </dd>
                        {order.status !== "closed" &&
                          order.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeliveryDraft(String(deliveryChargeValue));
                                setEditingDelivery(true);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-peacock-800 hover:bg-ivory-100"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                          )}
                      </div>
                    ) : null}
                  </div>

                  {editingDelivery && (
                    <form
                      onSubmit={handleSaveDeliveryCharge}
                      className="mt-2 flex items-center gap-2"
                    >
                      <input
                        type="number"
                        min={0}
                        step="10"
                        value={deliveryDraft}
                        onChange={(e) => setDeliveryDraft(e.target.value)}
                        aria-label="Delivery Charges in rupees"
                        className="w-28 rounded-lg border border-ivory-300 bg-white px-2.5 py-1 font-mono-num text-xs font-semibold text-peacock-900"
                      />
                      <button
                        type="submit"
                        disabled={savingDelivery}
                        className="rounded-lg bg-peacock-900 px-3 py-1 text-[11px] font-semibold text-ivory-50 hover:bg-peacock-800 disabled:opacity-60"
                      >
                        {savingDelivery ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDelivery(false)}
                        className="rounded-lg border border-ivory-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              )}
              {showDeposit ? (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Security Deposit</dt>
                  <dd className="font-mono-num font-semibold text-peacock-900">
                    {formatINR(order.deposit_required)}
                  </dd>
                </div>
              ) : (
                <div className="flex justify-between text-emerald-700">
                  <dt>Security Deposit</dt>
                  <dd className="font-semibold">Not required (School)</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-ivory-200 pt-2">
                <dt className="font-semibold text-peacock-900">Total Amount</dt>
                <dd className="font-mono-num font-bold text-peacock-950">
                  {formatINR(grandTotal)}
                </dd>
              </div>
              {order.late_fee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Late Fee</dt>
                  <dd className="font-mono-num text-rose-700">
                    {formatINR(order.late_fee)}
                  </dd>
                </div>
              )}
              {order.damage_charge > 0 && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Damage / Loss Charge</dt>
                  <dd className="font-mono-num text-rose-700">
                    {formatINR(order.damage_charge)}
                  </dd>
                </div>
              )}
              <div className="my-2 border-t border-ivory-200 pt-2 flex justify-between">
                <dt className="text-slate-500">
                  Booking / Paid Amount (Adv {formatINR(order.advance_paid)}
                  {order.deposit_paid > 0
                    ? ` + Dep ${formatINR(order.deposit_paid)}`
                    : ""}
                  {order.additional_rent_paid > 0
                    ? ` + Bal ${formatINR(order.additional_rent_paid)}`
                    : ""}
                  )
                </dt>
                <dd className="font-mono-num font-semibold text-emerald-700">
                  {formatINR(order.financials.total_collected)}
                </dd>
              </div>
              {order.deposit_refunded > 0 && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Deposit Refunded</dt>
                  <dd className="font-mono-num text-peacock-900">
                    {formatINR(order.deposit_refunded)}
                  </dd>
                </div>
              )}

              <div className="mt-3 rounded-xl bg-ivory-100 p-3">
                {order.financials.balance_due > 0 ? (
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-peacock-900">
                      Balance Due
                    </span>
                    <span className="font-mono-num text-lg font-bold text-rani-700">
                      {formatINR(order.financials.balance_due)}
                    </span>
                  </div>
                ) : order.financials.refundable_deposit > 0 ? (
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-amber-900">
                      Deposit Refund Pending
                    </span>
                    <span className="font-mono-num text-lg font-bold text-amber-800">
                      {formatINR(order.financials.refundable_deposit)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-emerald-800">
                      Account Status
                    </span>
                    <span className="font-bold text-emerald-700">
                      Fully Settled
                    </span>
                  </div>
                )}
              </div>
            </dl>

            {/* Record Payment / Refund Form */}
            <form
              onSubmit={handleRecordPayment}
              className="mt-4 space-y-2.5 border-t border-ivory-200 pt-4"
            >
              <p className="text-xs font-semibold text-peacock-900">
                Record Payment, Charge or Deposit Refund
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={payType}
                  onChange={(e) => setPayType(e.target.value as PaymentType)}
                  className="rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs"
                >
                  <option value="balance">Balance Payment</option>
                  <option value="advance">Advance</option>
                  <option value="deposit">Security Deposit</option>
                  <option value="late_fee">Add Late Fee</option>
                  <option value="damage_charge">Add Damage Charge</option>
                  <option value="deposit_refund">Refund Deposit</option>
                </select>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as PaymentMethod)
                  }
                  className="rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  type="number"
                  min={1}
                  step="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="w-32 rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-xs"
                />
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="UPI ref / note"
                  className="flex-1 rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-peacock-900 px-3 py-2 text-xs font-semibold text-ivory-50 hover:bg-peacock-800 disabled:opacity-60"
              >
                Record Entry
              </button>
            </form>

            {/* Payments History */}
            {order.payments.length > 0 && (
              <div className="mt-4 border-t border-ivory-200 pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Payment Ledger
                </p>
                <div className="space-y-1.5">
                  {order.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-medium text-peacock-900">
                          {PAYMENT_TYPE_LABELS[p.payment_type]}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          ({PAYMENT_METHOD_LABELS[p.method]})
                        </span>
                      </div>
                      <span
                        className={`font-mono-num font-semibold ${
                          p.payment_type === "deposit_refund"
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {p.payment_type === "deposit_refund" ? "−" : "+"}
                        {formatINR(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Return & Inspection Modal */}
      {returnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-ivory-300 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-rani-600">
                  Return Check-In
                </p>
                <h3 className="font-display text-xl font-semibold text-peacock-900">
                  Inspect Costumes & Settle Charges
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-ivory-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {order.items.map((it) => {
                const state = retItems[it.id] || {
                  returned: it.quantity,
                  damaged: 0,
                  lost: 0,
                };
                return (
                  <div
                    key={it.id}
                    className="rounded-2xl border border-ivory-200 bg-ivory-50/70 p-3.5"
                  >
                    <p className="text-sm font-semibold text-peacock-900">
                      {it.costume_name_snapshot} (
                      {getSizeLabel(it.size_snapshot, it.size_label)}) — Booked:{" "}
                      {it.quantity}
                    </p>
                    {it.rate_type === "purchase" ? (
                      <p className="mt-1.5 text-xs font-medium text-rani-700">
                        Purchased outright — no return required.
                      </p>
                    ) : (
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <label>
                        <span className="text-slate-500">Returned Qty</span>
                        <input
                          type="number"
                          min={0}
                          max={it.quantity}
                          value={state.returned}
                          onChange={(e) =>
                            setRetItems((prev) => ({
                              ...prev,
                              [it.id]: {
                                ...state,
                                returned: Number(e.target.value),
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-1.5 font-mono-num"
                        />
                      </label>
                      <label>
                        <span className="text-rose-700">Damaged Qty</span>
                        <input
                          type="number"
                          min={0}
                          max={it.quantity}
                          value={state.damaged}
                          onChange={(e) =>
                            setRetItems((prev) => ({
                              ...prev,
                              [it.id]: {
                                ...state,
                                damaged: Number(e.target.value),
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-1.5 font-mono-num"
                        />
                      </label>
                      <label>
                        <span className="text-slate-600">Lost Qty</span>
                        <input
                          type="number"
                          min={0}
                          max={it.quantity}
                          value={state.lost}
                          onChange={(e) =>
                            setRetItems((prev) => ({
                              ...prev,
                              [it.id]: {
                                ...state,
                                lost: Number(e.target.value),
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-1.5 font-mono-num"
                        />
                      </label>
                    </div>
                    )}
                  </div>
                );
              })}

              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Late Fee (₹){" "}
                    {overdueDays > 0 && (
                      <span className="font-normal text-rose-700">
                        ({overdueDays}d × ₹{shopSettings.default_daily_late_fee})
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={retLateFee}
                    onChange={(e) => setRetLateFee(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Damage / Loss Charge (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={retDamageCharge}
                    onChange={(e) => setRetDamageCharge(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Deposit Refunded Now (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={retDepositRefund}
                    onChange={(e) => setRetDepositRefund(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Refund Mode
                  </label>
                  <select
                    value={retRefundMethod}
                    onChange={(e) =>
                      setRetRefundMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-sm"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="rounded-xl border border-ivory-300 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runTransition("returned", {
                      late_fee: retLateFee,
                      damage_charge: retDamageCharge,
                      deposit_refunded:
                        retDepositRefund > 0 ? retDepositRefund : undefined,
                      refund_method: retRefundMethod,
                      return_items: order.items.map((it) => ({
                        order_item_id: it.id,
                        returned_quantity:
                          retItems[it.id]?.returned ?? it.quantity,
                        damaged_quantity: retItems[it.id]?.damaged ?? 0,
                        lost_quantity: retItems[it.id]?.lost ?? 0,
                      })),
                    })
                  }
                  className="rounded-xl bg-peacock-900 px-5 py-2 text-sm font-semibold text-white hover:bg-peacock-800 disabled:opacity-60"
                >
                  {busy ? "Processing..." : "Confirm Return Check-In"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Delete Order Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-peacock-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                    Permanent Action
                  </p>
                  <h3 className="font-display text-lg font-semibold text-peacock-900">
                    Delete Order {order.order_number}?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-ivory-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This will permanently remove order{" "}
              <strong className="font-mono-num text-peacock-900">
                {order.order_number}
              </strong>{" "}
              ({order.organization_name || order.customer_name}), immediately
              release its reserved costume stock, and invalidate its public
              tracking link.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingOrder}
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-xl border border-ivory-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-ivory-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingOrder}
                onClick={handleDeleteOrder}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingOrder ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
