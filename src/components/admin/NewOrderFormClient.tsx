"use client";

import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  COSTUME_CATEGORIES,
  addDaysISO,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
  todayISO,
} from "@/lib/constants";
import type {
  CostumeWithAvailability,
  CustomerType,
  FulfillmentMethod,
  PaymentMethod,
} from "@/lib/types";

interface Props {
  initialCostumes: CostumeWithAvailability[];
  initialPickup: string;
  initialReturn: string;
}

export function NewOrderFormClient({
  initialCostumes,
  initialPickup,
  initialReturn,
}: Props) {
  const router = useRouter();
  const today = todayISO();

  const [customerType, setCustomerType] = useState<CustomerType>("school");
  const [customerName, setCustomerName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [studentNames, setStudentNames] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState(addDaysISO(today, 2));
  const [pickupDate, setPickupDate] = useState(initialPickup);
  const [returnDate, setReturnDate] = useState(initialReturn);
  const [fulfillmentMethod, setFulfillmentMethod] =
    useState<FulfillmentMethod>("pickup");

  // Availability & cart
  const [costumes, setCostumes] =
    useState<CostumeWithAvailability[]>(initialCostumes);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerCategory, setPickerCategory] = useState("all");
  const [cart, setCart] = useState<Record<string, number>>({});

  // Financials
  const [discountAmount, setDiscountAmount] = useState(0);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [depositPaid, setDepositPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshAvailability(nextPickup: string, nextReturn: string) {
    if (nextReturn < nextPickup) return;
    setLoadingAvail(true);
    try {
      const res = await fetch(
        `/api/admin/availability?start=${encodeURIComponent(nextPickup)}&end=${encodeURIComponent(nextReturn)}`
      );
      const data = (await res.json()) as { costumes?: CostumeWithAvailability[] };
      if (data.costumes) {
        setCostumes(data.costumes);
      }
    } finally {
      setLoadingAvail(false);
    }
  }

  const costumeMap = new Map(costumes.map((c) => [c.id, c]));
  const cartEntries = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ costume: costumeMap.get(id), id, qty }))
    .filter(
      (
        entry
      ): entry is {
        costume: CostumeWithAvailability;
        id: string;
        qty: number;
      } => Boolean(entry.costume)
    );

  const subtotalRent = cartEntries.reduce(
    (sum, e) => sum + e.costume.rent_amount * e.qty,
    0
  );
  const depositRequired = cartEntries.reduce(
    (sum, e) => sum + e.costume.deposit_amount * e.qty,
    0
  );
  const totalRent = Math.max(0, subtotalRent - discountAmount);
  const balanceDue = Math.max(
    0,
    totalRent + depositRequired - (advancePaid + depositPaid)
  );

  function updateCartQty(costumeId: string, delta: number) {
    const c = costumeMap.get(costumeId);
    if (!c) return;
    setCart((prev) => {
      const current = prev[costumeId] || 0;
      const next = Math.max(0, Math.min(c.available_quantity, current + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[costumeId];
      else copy[costumeId] = next;
      return copy;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (cartEntries.length === 0) {
      setError("Please add at least one costume to the order.");
      return;
    }
    if (returnDate < pickupDate) {
      setError("Return date must be on or after pickup date.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_type: customerType,
          customer_name: customerName,
          organization_name:
            customerType === "school" ? organizationName || null : null,
          customer_phone: customerPhone,
          customer_address: customerAddress || null,
          student_names: studentNames || null,
          internal_notes: internalNotes || null,
          event_name: eventName || null,
          event_date: eventDate,
          pickup_date: pickupDate,
          return_date: returnDate,
          fulfillment_method: fulfillmentMethod,
          discount_amount: Number(discountAmount) || 0,
          advance_paid: Number(advancePaid) || 0,
          deposit_paid: Number(depositPaid) || 0,
          payment_method: paymentMethod,
          items: cartEntries.map((e) => ({
            costume_id: e.id,
            quantity: e.qty,
          })),
        }),
      });
      const data = (await res.json()) as {
        order_id?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.order_id) {
        setError(data.error || "Could not book order.");
        if (data.code === "INSUFFICIENT_STOCK") {
          await refreshAvailability(pickupDate, returnDate);
        }
        setSubmitting(false);
        return;
      }

      router.push(`/admin/orders/${data.order_id}`);
      router.refresh();
    } catch {
      setError("Network error while booking order.");
      setSubmitting(false);
    }
  }

  const visibleCostumes = costumes.filter((c) => {
    if (pickerCategory !== "all" && c.category !== pickerCategory) return false;
    if (pickerSearch.trim()) {
      const q = pickerSearch.trim().toLowerCase();
      if (
        !`${c.name} ${c.sku} ${getSizeLabel(c.size)}`.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
          Concurrency-Safe Booking
        </p>
        <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
          Create New Rental Order
        </h2>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Customer & Schedule Details */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              1. Customer & Event Details
            </h3>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCustomerType("school")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  customerType === "school"
                    ? "border-peacock-900 bg-peacock-900 text-ivory-50"
                    : "border-ivory-300 bg-ivory-50 text-peacock-900"
                }`}
              >
                <Building2 className="h-4 w-4" />
                School / Group
              </button>
              <button
                type="button"
                onClick={() => setCustomerType("individual")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  customerType === "individual"
                    ? "border-peacock-900 bg-peacock-900 text-ivory-50"
                    : "border-ivory-300 bg-ivory-50 text-peacock-900"
                }`}
              >
                <User className="h-4 w-4" />
                Individual
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {customerType === "school" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    School / Academy Name *
                  </label>
                  <input
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="e.g. Symbiosis Primary School"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  {customerType === "school"
                    ? "Coordinator / Teacher Name *"
                    : "Customer Full Name *"}
                </label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Mrs. Kavita Rao"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Phone / WhatsApp * (Private)
                  </label>
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98220 12345"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Fulfillment
                  </label>
                  <select
                    value={fulfillmentMethod}
                    onChange={(e) =>
                      setFulfillmentMethod(e.target.value as FulfillmentMethod)
                    }
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm"
                  >
                    <option value="pickup">Shop Counter Pickup</option>
                    <option value="delivery">Doorstep Delivery</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Address (Private — never shown on tracking link)
                </label>
                <input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Street, locality, Pune"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Event / Function Name
                </label>
                <input
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. Annual Day Play / Janmashtami"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>

              {/* Rental Dates */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Pickup Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={pickupDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPickupDate(v);
                      const nextRet = returnDate < v ? addDaysISO(v, 2) : returnDate;
                      setReturnDate(nextRet);
                      if (eventDate < v) setEventDate(v);
                      refreshAvailability(v, nextRet);
                    }}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Event Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Return Date *
                  </label>
                  <input
                    required
                    type="date"
                    min={pickupDate}
                    value={returnDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setReturnDate(v);
                      refreshAvailability(pickupDate, v);
                    }}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Student Names / Roster (Private — hidden from public tracking)
                </label>
                <textarea
                  rows={2}
                  value={studentNames}
                  onChange={(e) => setStudentNames(e.target.value)}
                  placeholder="Optional student-to-costume roster for school orders"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Internal Staff Notes (Private — hidden from public tracking)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Pinning adjustments, special props, call instructions..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Payment Collection Card */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              3. Advance, Deposit & Totals
            </h3>

            <div className="mt-3 space-y-2 rounded-xl bg-ivory-50 p-3.5 font-mono-num text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal Rent</span>
                <span className="font-semibold text-peacock-900">
                  {formatINR(subtotalRent)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Net Rent (after discount)</span>
                <span className="font-semibold text-peacock-900">
                  {formatINR(totalRent)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Security Deposit Required</span>
                <span className="font-semibold text-peacock-900">
                  {formatINR(depositRequired)}
                </span>
              </div>
              <div className="flex justify-between border-t border-ivory-300 pt-2 text-sm">
                <span className="font-sans font-semibold text-peacock-900">
                  Remaining Balance Due
                </span>
                <span className="font-bold text-rani-700">
                  {formatINR(balanceDue)}
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Discount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Advance Paid Now (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(Number(e.target.value))}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Deposit Paid Now (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={depositPaid}
                  onChange={(e) => setDepositPaid(Number(e.target.value))}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cartEntries.length === 0}
              className="mt-5 w-full rounded-xl bg-peacock-900 px-5 py-3 text-sm font-semibold text-ivory-50 shadow-sm transition hover:bg-peacock-800 disabled:opacity-50"
            >
              {submitting
                ? "Verifying stock & booking..."
                : `Confirm Booking (${cartEntries.reduce((s, e) => s + e.qty, 0)} Costumes)`}
            </button>
          </section>
        </div>

        {/* Right: Live Date-Range Costume Picker + Selected Cart */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  2. Select Costumes for {pickupDate} → {returnDate}
                </h3>
                <p className="text-xs text-slate-500">
                  Live availability checked for your exact rental window; atomic
                  database locks block double booking.
                </p>
              </div>
              {loadingAvail && (
                <span className="text-xs font-medium text-peacock-700">
                  Refreshing availability...
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search costume or size..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <select
                value={pickerCategory}
                onChange={(e) => setPickerCategory(e.target.value)}
                className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-sm"
              >
                <option value="all">All Categories</option>
                {COSTUME_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {visibleCostumes.map((c) => {
                const selectedQty = cart[c.id] || 0;
                const unavailable = c.available_quantity <= 0;
                return (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      selectedQty > 0
                        ? "border-peacock-700 bg-peacock-100/25"
                        : "border-ivory-200 bg-ivory-50/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-peacock-900">
                        {c.photo_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={c.photo_url}
                            alt={c.name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-peacock-900">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {getCategoryLabel(c.category)} · {getSizeLabel(c.size)} ·{" "}
                          <span className="font-mono-num text-peacock-900">
                            {formatINR(c.rent_amount)}
                          </span>{" "}
                          (Dep {formatINR(c.deposit_amount)})
                        </p>
                        <p
                          className={`mt-0.5 font-mono-num text-[11px] font-semibold ${
                            unavailable
                              ? "text-rose-700"
                              : c.is_low_stock
                                ? "text-amber-700"
                                : "text-emerald-700"
                          }`}
                        >
                          {unavailable
                            ? "0 available for these dates"
                            : `${c.available_quantity} available for these dates`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={selectedQty === 0}
                        onClick={() => updateCartQty(c.id, -1)}
                        aria-label={`Remove one ${c.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-ivory-300 bg-white text-peacock-900 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-num text-sm font-bold text-peacock-900">
                        {selectedQty}
                      </span>
                      <button
                        type="button"
                        disabled={unavailable || selectedQty >= c.available_quantity}
                        onClick={() => updateCartQty(c.id, 1)}
                        aria-label={`Add one ${c.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-peacock-900 text-ivory-50 disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Selected Basket */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-marigold-600" />
              <h3 className="font-display text-lg font-semibold text-peacock-900">
                Selected Costumes ({cartEntries.length} lines)
              </h3>
            </div>

            {cartEntries.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Use the + buttons above to add costumes for this order.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-ivory-200">
                {cartEntries.map(({ costume, id, qty }) => (
                  <div
                    key={id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-peacock-900">
                        {costume.name} ({getSizeLabel(costume.size)})
                      </p>
                      <p className="font-mono-num text-slate-500">
                        {qty} × {formatINR(costume.rent_amount)} rent ·{" "}
                        {qty} × {formatINR(costume.deposit_amount)} deposit
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num font-bold text-peacock-900">
                        {formatINR(costume.rent_amount * qty)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => {
                            const copy = { ...prev };
                            delete copy[id];
                            return copy;
                          })
                        }
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </form>
    </div>
  );
}
