"use client";

import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarCheck,
  CheckCircle2,
  FolderPlus,
  Minus,
  PackageCheck,
  Plus,
  Save,
  Search,
  ShoppingBag,
  Trash2,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  COSTUME_CATEGORIES,
  addDaysISO,
  formatINR,
  getCategoryLabel,
  getSizeLabel,
  todayISO,
} from "@/lib/constants";
import { SIZE_CATEGORIES, autoCategorizeSize } from "@/lib/sizing";
import type {
  CostumeWithAvailability,
  CustomerType,
  FulfillmentMethod,
  OrderDetail,
  OrderRateType,
  PaymentMethod,
} from "@/lib/types";

interface DraftGroup {
  id?: string | null;
  temp_key: string;
  group_name: string;
  teacher_name: string;
  notes: string;
}

interface DraftLine {
  line_key: string;
  id?: string | null;
  costume_id: string;
  quantity: number;
  rate_type: OrderRateType;
  unit_rate: number;
  group_key: string | null;
}

interface Props {
  initialCostumes: CostumeWithAvailability[];
  initialPickup: string;
  initialReturn: string;
  defaultRateMode?: OrderRateType;
  existingOrder?: OrderDetail;
}

export function NewOrderFormClient({
  initialCostumes,
  initialPickup,
  initialReturn,
  defaultRateMode = "rental",
  existingOrder,
}: Props) {
  const router = useRouter();
  const today = todayISO();
  const isEdit = Boolean(existingOrder);

  const [customerType, setCustomerType] = useState<CustomerType>(
    existingOrder?.customer_type ?? "school"
  );
  const [customerName, setCustomerName] = useState(
    existingOrder?.customer_name ?? ""
  );
  const [organizationName, setOrganizationName] = useState(
    existingOrder?.organization_name ?? ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    existingOrder?.customer_phone ?? ""
  );
  const [customerAddress, setCustomerAddress] = useState(
    existingOrder?.customer_address ?? ""
  );
  const [studentNames, setStudentNames] = useState(
    existingOrder?.student_names ?? ""
  );
  const [internalNotes, setInternalNotes] = useState(
    existingOrder?.internal_notes ?? ""
  );
  const [eventName, setEventName] = useState(existingOrder?.event_name ?? "");
  const [eventDate, setEventDate] = useState(
    existingOrder?.event_date ?? addDaysISO(today, 2)
  );
  const [pickupDate, setPickupDate] = useState(
    existingOrder?.pickup_date ?? initialPickup
  );
  const [returnDate, setReturnDate] = useState(
    existingOrder?.return_date ?? initialReturn
  );
  const [fulfillmentMethod, setFulfillmentMethod] =
    useState<FulfillmentMethod>(existingOrder?.fulfillment_method ?? "pickup");

  // Teacher / Dance Groups for School orders
  const [groups, setGroups] = useState<DraftGroup[]>(() =>
    (existingOrder?.groups ?? []).map((g) => ({
      id: g.id,
      temp_key: g.id,
      group_name: g.group_name,
      teacher_name: g.teacher_name ?? "",
      notes: g.notes ?? "",
    }))
  );
  const [activeGroupKey, setActiveGroupKey] = useState<string | null>(
    existingOrder?.groups?.[0]?.id ?? null
  );
  const [newGroupName, setNewGroupName] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");

  // Availability, Pricing Mode & Cart Lines
  const [costumes, setCostumes] =
    useState<CostumeWithAvailability[]>(initialCostumes);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerCategory, setPickerCategory] = useState("all");
  const [pickerSizeCategory, setPickerSizeCategory] = useState("all");
  const [defaultRateType, setDefaultRateType] =
    useState<OrderRateType>(defaultRateMode);

  const [lines, setLines] = useState<DraftLine[]>(() =>
    (existingOrder?.items ?? []).map((it) => ({
      line_key: it.id,
      id: it.id,
      costume_id: it.costume_id,
      quantity: it.quantity,
      rate_type: it.rate_type ?? "rental",
      unit_rate: Number(it.unit_rent),
      group_key: it.group_id ?? null,
    }))
  );

  // Financials
  const [discountAmount, setDiscountAmount] = useState(
    Number(existingOrder?.discount_amount ?? 0)
  );
  const [deliveryCharge, setDeliveryCharge] = useState(
    Number(existingOrder?.delivery_charge ?? 0)
  );
  const [customDeposit, setCustomDeposit] = useState<number | null>(
    existingOrder && existingOrder.customer_type === "individual"
      ? Number(existingOrder.deposit_required)
      : null
  );
  const [bookingAmount, setBookingAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const [submittingAction, setSubmittingAction] = useState<
    "booked" | "delivered" | "edit" | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshAvailability(nextPickup: string, nextReturn: string) {
    if (nextReturn < nextPickup) return;
    setLoadingAvail(true);
    try {
      const qs = new URLSearchParams({ start: nextPickup, end: nextReturn });
      if (existingOrder?.id) qs.set("excludeOrderId", existingOrder.id);
      const res = await fetch(`/api/admin/availability?${qs.toString()}`);
      const data = (await res.json()) as { costumes?: CostumeWithAvailability[] };
      if (data.costumes) {
        setCostumes(data.costumes);
      }
    } finally {
      setLoadingAvail(false);
    }
  }

  const costumeMap = useMemo(
    () => new Map(costumes.map((c) => [c.id, c])),
    [costumes]
  );

  const allocatedByCostume = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lines) {
      map.set(l.costume_id, (map.get(l.costume_id) ?? 0) + l.quantity);
    }
    return map;
  }, [lines]);

  // Totals calculation
  const subtotalAmount = lines.reduce(
    (sum, l) => sum + Number(l.unit_rate || 0) * l.quantity,
    0
  );
  const netRentOrPurchase = Math.max(0, subtotalAmount - (Number(discountAmount) || 0));

  const autoDepositRequired =
    customerType === "school"
      ? 0
      : lines.reduce((sum, l) => {
          if (l.rate_type === "purchase") return sum;
          const c = costumeMap.get(l.costume_id);
          return sum + Number(c?.deposit_amount ?? 0) * l.quantity;
        }, 0);

  const effectiveDeposit =
    customerType === "school"
      ? 0
      : customDeposit !== null
        ? Math.max(0, customDeposit)
        : autoDepositRequired;

  const effectiveDeliveryCharge =
    customerType === "school" ? Math.max(0, Number(deliveryCharge) || 0) : 0;

  const grandTotalAmount =
    netRentOrPurchase + effectiveDeliveryCharge + effectiveDeposit;

  const alreadyCollected = existingOrder
    ? Number(existingOrder.financials.total_collected)
    : Math.max(0, Number(bookingAmount) || 0);

  const balanceAmount = Math.max(0, grandTotalAmount - alreadyCollected);
  const totalCostumeUnits = lines.reduce((s, l) => s + l.quantity, 0);

  function handleAddGroup() {
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    const key = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setGroups((prev) => [
      ...prev,
      {
        id: null,
        temp_key: key,
        group_name: trimmed,
        teacher_name: newTeacherName.trim(),
        notes: "",
      },
    ]);
    setActiveGroupKey(key);
    setNewGroupName("");
    setNewTeacherName("");
  }

  function handleRemoveGroup(tempKey: string) {
    setGroups((prev) => prev.filter((g) => g.temp_key !== tempKey));
    setLines((prev) =>
      prev.map((l) => (l.group_key === tempKey ? { ...l, group_key: null } : l))
    );
    if (activeGroupKey === tempKey) setActiveGroupKey(null);
  }

  function addOrIncrementCostume(costume: CostumeWithAvailability, delta: number) {
    const targetGroupKey = customerType === "school" ? activeGroupKey : null;
    const existingIdx = lines.findIndex(
      (l) =>
        l.costume_id === costume.id &&
        (l.group_key ?? null) === (targetGroupKey ?? null) &&
        l.rate_type === defaultRateType
    );

    const totalUsed = allocatedByCostume.get(costume.id) ?? 0;

    if (delta > 0) {
      if (totalUsed >= costume.available_quantity) return;
      if (existingIdx >= 0) {
        setLines((prev) =>
          prev.map((l, i) =>
            i === existingIdx ? { ...l, quantity: l.quantity + 1 } : l
          )
        );
      } else {
        const unitRate =
          defaultRateType === "purchase"
            ? Number(costume.purchase_amount || costume.rent_amount)
            : Number(costume.rent_amount);
        setLines((prev) => [
          ...prev,
          {
            line_key: `${costume.id}-${targetGroupKey || "none"}-${defaultRateType}-${Date.now()}`,
            id: null,
            costume_id: costume.id,
            quantity: 1,
            rate_type: defaultRateType,
            unit_rate: unitRate,
            group_key: targetGroupKey,
          },
        ]);
      }
      return;
    }

    if (existingIdx >= 0) {
      setLines((prev) => {
        const nextQty = prev[existingIdx].quantity - 1;
        if (nextQty <= 0) return prev.filter((_, i) => i !== existingIdx);
        return prev.map((l, i) =>
          i === existingIdx ? { ...l, quantity: nextQty } : l
        );
      });
    } else {
      // Decrement last matching line for this costume if active group had 0
      const anyIdx = lines.findIndex((l) => l.costume_id === costume.id);
      if (anyIdx >= 0) {
        setLines((prev) => {
          const nextQty = prev[anyIdx].quantity - 1;
          if (nextQty <= 0) return prev.filter((_, i) => i !== anyIdx);
          return prev.map((l, i) =>
            i === anyIdx ? { ...l, quantity: nextQty } : l
          );
        });
      }
    }
  }

  function updateLineQty(lineKey: string, delta: number) {
    setLines((prev) => {
      const target = prev.find((l) => l.line_key === lineKey);
      if (!target) return prev;
      const c = costumeMap.get(target.costume_id);
      const totalUsed = prev
        .filter((l) => l.costume_id === target.costume_id)
        .reduce((s, l) => s + l.quantity, 0);
      if (delta > 0 && c && totalUsed >= c.available_quantity) return prev;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) return prev.filter((l) => l.line_key !== lineKey);
      return prev.map((l) =>
        l.line_key === lineKey ? { ...l, quantity: nextQty } : l
      );
    });
  }

  function updateLineRateType(lineKey: string, nextType: OrderRateType) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.line_key !== lineKey) return l;
        const c = costumeMap.get(l.costume_id);
        const suggested = c
          ? nextType === "purchase"
            ? Number(c.purchase_amount || c.rent_amount)
            : Number(c.rent_amount)
          : l.unit_rate;
        return { ...l, rate_type: nextType, unit_rate: suggested };
      })
    );
  }

  async function submitOrder(action: "booked" | "delivered" | "edit") {
    setError(null);

    if (!customerName.trim() || customerName.trim().length < 2) {
      setError("Please enter customer / coordinator name.");
      return;
    }
    if (customerType === "school" && !organizationName.trim()) {
      setError("Please enter the School / Academy name.");
      return;
    }
    if (!customerPhone.trim() || customerPhone.trim().length < 7) {
      setError("Please enter a valid phone / WhatsApp number.");
      return;
    }
    if (lines.length === 0) {
      setError("Please add at least one costume to the order.");
      return;
    }
    if (returnDate < pickupDate) {
      setError("Return date must be on or after pickup date.");
      return;
    }

    setSubmittingAction(action);
    try {
      const activeGroups = customerType === "school" ? groups : [];
      const payloadItems = lines.map((l) => ({
        ...(isEdit && l.id ? { id: l.id } : {}),
        costume_id: l.costume_id,
        quantity: l.quantity,
        rate_type: l.rate_type,
        unit_rate: Number(l.unit_rate) || 0,
        group_key: customerType === "school" ? l.group_key : null,
      }));
      const payloadGroups = activeGroups.map((g) => ({
        ...(isEdit && g.id ? { id: g.id } : {}),
        temp_key: g.temp_key,
        group_name: g.group_name,
        teacher_name: g.teacher_name || null,
        notes: g.notes || null,
      }));

      if (isEdit && existingOrder) {
        const res = await fetch(`/api/admin/orders/${existingOrder.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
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
            delivery_charge: effectiveDeliveryCharge,
            deposit_override:
              customerType === "school" ? 0 : effectiveDeposit,
            groups: payloadGroups,
            items: payloadItems,
          }),
        });
        const data = (await res.json()) as {
          order?: OrderDetail;
          error?: string;
          code?: string;
        };
        if (!res.ok || !data.order) {
          setError(data.error || "Could not update order.");
          if (data.code === "INSUFFICIENT_STOCK") {
            await refreshAvailability(pickupDate, returnDate);
          }
          setSubmittingAction(null);
          return;
        }
        router.push(`/admin/orders/${existingOrder.id}`);
        router.refresh();
        return;
      }

      // Split Booking Amount cleanly across advance & deposit (individual orders)
      const bookAmt = Math.max(0, Number(bookingAmount) || 0);
      let advancePaid = bookAmt;
      let depositPaid = 0;
      if (customerType === "individual" && effectiveDeposit > 0 && bookAmt > netRentOrPurchase) {
        advancePaid = netRentOrPurchase;
        depositPaid = Math.min(effectiveDeposit, bookAmt - netRentOrPurchase);
      }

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
          initial_status: action === "delivered" ? "delivered" : "booked",
          discount_amount: Number(discountAmount) || 0,
          delivery_charge: effectiveDeliveryCharge,
          deposit_override: customerType === "school" ? 0 : effectiveDeposit,
          advance_paid: advancePaid,
          deposit_paid: depositPaid,
          payment_method: paymentMethod,
          groups: payloadGroups,
          items: payloadItems,
        }),
      });
      const data = (await res.json()) as {
        order_id?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.order_id) {
        setError(data.error || "Could not create order.");
        if (data.code === "INSUFFICIENT_STOCK") {
          await refreshAvailability(pickupDate, returnDate);
        }
        setSubmittingAction(null);
        return;
      }

      router.push(`/admin/orders/${data.order_id}`);
      router.refresh();
    } catch {
      setError("Network error while saving order.");
      setSubmittingAction(null);
    }
  }

  const visibleCostumes = costumes.filter((c) => {
    const sizeLabel = getSizeLabel(c.size, c.size_label);
    const sizeCat = c.size_category ?? autoCategorizeSize(sizeLabel);
    if (pickerCategory !== "all" && c.category !== pickerCategory) return false;
    if (pickerSizeCategory !== "all" && sizeCat !== pickerSizeCategory)
      return false;
    if (pickerSearch.trim()) {
      const q = pickerSearch.trim().toLowerCase();
      if (
        !`${c.name} ${c.sku} ${sizeLabel}`.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const groupNameMap = new Map(
    groups.map((g) => [
      g.temp_key,
      g.teacher_name ? `${g.group_name} (${g.teacher_name})` : g.group_name,
    ])
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <Link
        href={isEdit && existingOrder ? `/admin/orders/${existingOrder.id}` : "/admin/orders"}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-peacock-700 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {isEdit ? `Back to Order ${existingOrder?.order_number}` : "Back to Orders"}
      </Link>

      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rani-600">
          {isEdit ? "Edit Order (Concurrency-Safe)" : "Concurrency-Safe Counter Booking"}
        </p>
        <h2 className="font-display text-2xl font-semibold text-peacock-900 sm:text-3xl">
          {isEdit
            ? `Edit ${existingOrder?.order_number}`
            : "Create New Rental / Purchase Order"}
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Customer, Dates & Payment */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <h3 className="font-display text-lg font-semibold text-peacock-900">
              1. Customer & Show Schedule
            </h3>

            {!isEdit ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerType("school");
                    setCustomDeposit(null);
                  }}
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
                  onClick={() => {
                    setCustomerType("individual");
                    setCustomDeposit(null);
                  }}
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
            ) : (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ivory-200 px-3 py-1 text-xs font-semibold uppercase text-peacock-900">
                {customerType === "school" ? (
                  <Building2 className="h-3.5 w-3.5" />
                ) : (
                  <User className="h-3.5 w-3.5" />
                )}
                {customerType} Order
              </div>
            )}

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
                  placeholder="Street, locality, city"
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
                  Student Names / Roster (Private)
                </label>
                <textarea
                  rows={2}
                  value={studentNames}
                  onChange={(e) => setStudentNames(e.target.value)}
                  placeholder="Optional student-to-costume roster"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-peacock-900">
                  Internal Staff Notes (Private)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Pinning adjustments, special props, delivery instructions..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 px-3.5 py-2 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Payment & Totals Card */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-peacock-900">
                3.{" "}
                {customerType === "school"
                  ? "School Billing & Totals"
                  : "Rent, Deposit & Balance"}
              </h3>
              {customerType === "school" && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  No Deposit (School)
                </span>
              )}
            </div>

            {/* Clean Summary Box (Exact 5 fields for Individual; Deposit-free for School) */}
            <div className="mt-3 space-y-2 rounded-xl border border-ivory-200 bg-ivory-50 p-3.5 font-mono-num text-xs">
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">
                  Rent / Costume Charges
                </span>
                <span className="font-semibold text-peacock-900">
                  {formatINR(netRentOrPurchase)}
                </span>
              </div>

              {customerType === "school" && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">
                    Delivery Charges
                  </span>
                  <span className="font-semibold text-peacock-900">
                    {formatINR(effectiveDeliveryCharge)}
                  </span>
                </div>
              )}

              {customerType === "individual" && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">
                    Security Deposit
                  </span>
                  <span className="font-semibold text-peacock-900">
                    {formatINR(effectiveDeposit)}
                  </span>
                </div>
              )}

              <div className="flex justify-between border-t border-ivory-300 pt-2">
                <span className="font-sans font-semibold text-peacock-900">
                  Total Amount
                </span>
                <span className="font-bold text-peacock-950">
                  {formatINR(grandTotalAmount)}
                </span>
              </div>

              <div className="flex justify-between text-emerald-800">
                <span className="font-sans">
                  {isEdit ? "Total Paid So Far" : "Booking Amount"}
                </span>
                <span className="font-semibold">
                  −{formatINR(alreadyCollected)}
                </span>
              </div>

              <div className="flex justify-between border-t border-ivory-300 pt-2 text-sm">
                <span className="font-sans font-semibold text-peacock-900">
                  Balance Amount
                </span>
                <span className="font-bold text-rani-700">
                  {formatINR(balanceAmount)}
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

              {customerType === "school" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-peacock-900">
                    Delivery Charges (₹) — School
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(Number(e.target.value))}
                    placeholder="0"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                  />
                </div>
              )}

              {customerType === "individual" && (
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-peacock-900">
                    <span>Security Deposit (₹)</span>
                    {customDeposit !== null && (
                      <button
                        type="button"
                        onClick={() => setCustomDeposit(null)}
                        className="text-[10px] font-medium text-peacock-700 underline"
                      >
                        Auto ({formatINR(autoDepositRequired)})
                      </button>
                    )}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={effectiveDeposit}
                    onChange={(e) => setCustomDeposit(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 font-mono-num text-sm"
                  />
                </div>
              )}

              {!isEdit && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-peacock-900">
                      Booking Amount Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={bookingAmount}
                      onChange={(e) => setBookingAmount(Number(e.target.value))}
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
                </>
              )}
            </div>

            {/* Submit Actions: TWO buttons on Create ("Confirm Booking" & "Delivered"); Save on Edit */}
            {isEdit ? (
              <button
                type="button"
                disabled={Boolean(submittingAction) || lines.length === 0}
                onClick={() => submitOrder("edit")}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-peacock-900 px-5 py-3 text-sm font-semibold text-ivory-50 shadow-sm transition hover:bg-peacock-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4 text-marigold-400" />
                {submittingAction === "edit"
                  ? "Saving changes & locking stock..."
                  : `Save Order Changes (${totalCostumeUnits} Costumes)`}
              </button>
            ) : (
              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={Boolean(submittingAction) || lines.length === 0}
                  onClick={() => submitOrder("booked")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-peacock-900 px-4 py-3 text-xs font-semibold text-ivory-50 shadow-sm transition hover:bg-peacock-800 disabled:opacity-50"
                >
                  <CalendarCheck className="h-4 w-4 text-marigold-300" />
                  {submittingAction === "booked"
                    ? "Booking..."
                    : `Confirm Booking (${totalCostumeUnits})`}
                </button>
                <button
                  type="button"
                  disabled={Boolean(submittingAction) || lines.length === 0}
                  onClick={() => submitOrder("delivered")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-marigold-500 px-4 py-3 text-xs font-bold text-peacock-950 shadow-sm transition hover:bg-marigold-400 disabled:opacity-50"
                >
                  <PackageCheck className="h-4 w-4" />
                  {submittingAction === "delivered"
                    ? "Marking Delivered..."
                    : "Delivered (Hand Over Now)"}
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right: Groups Builder (School) + Date-Range Costume Picker + Selected Basket */}
        <div className="space-y-5 lg:col-span-7">
          {/* Teacher / Dance Groups Builder for School Orders */}
          {customerType === "school" && (
            <section className="rounded-2xl border border-peacock-700/25 bg-white p-5">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-peacock-700" />
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Teacher / Dance Groups (Optional)
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Create separate groups per dance or teacher under this school order
                to pack and track statuses group-wise.
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-12">
                <input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Dance / Act name (e.g. Peacock Dance)"
                  className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-xs outline-none focus:border-peacock-700 focus:bg-white sm:col-span-5"
                />
                <input
                  value={newTeacherName}
                  onChange={(e) => setNewTeacherName(e.target.value)}
                  placeholder="Teacher name (e.g. Ms. Priya)"
                  className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-xs outline-none focus:border-peacock-700 focus:bg-white sm:col-span-4"
                />
                <button
                  type="button"
                  onClick={handleAddGroup}
                  disabled={!newGroupName.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-peacock-900 px-3 py-2 text-xs font-semibold text-ivory-50 transition hover:bg-peacock-800 disabled:opacity-45 sm:col-span-3"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-marigold-300" />
                  Add Group
                </button>
              </div>

              {groups.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-500">
                    Adding costumes to:
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveGroupKey(null)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      activeGroupKey === null
                        ? "bg-peacock-900 text-ivory-50"
                        : "border border-ivory-300 bg-ivory-50 text-slate-600 hover:bg-ivory-100"
                    }`}
                  >
                    General / Ungrouped
                  </button>
                  {groups.map((g) => {
                    const active = activeGroupKey === g.temp_key;
                    return (
                      <span
                        key={g.temp_key}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "border-marigold-500 bg-marigold-100 text-peacock-950"
                            : "border-ivory-300 bg-white text-peacock-900"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveGroupKey(g.temp_key)}
                          className="inline-flex items-center gap-1"
                        >
                          {active && (
                            <CheckCircle2 className="h-3 w-3 text-peacock-900" />
                          )}
                          {g.group_name}
                          {g.teacher_name ? ` · ${g.teacher_name}` : ""}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveGroup(g.temp_key)}
                          aria-label={`Remove group ${g.group_name}`}
                          className="ml-0.5 text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Costume Picker */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  2. Select Costumes ({pickupDate} → {returnDate})
                </h3>
                <p className="text-xs text-slate-500">
                  Live date-range stock check; atomic locks prevent double booking.
                </p>
              </div>

              {/* Rental vs Purchasing Rate Toggle */}
              <div className="inline-flex rounded-xl border border-ivory-300 bg-ivory-50 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setDefaultRateType("rental")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    defaultRateType === "rental"
                      ? "bg-peacock-900 text-marigold-300"
                      : "text-slate-600"
                  }`}
                >
                  Rental Rate
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultRateType("purchase")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    defaultRateType === "purchase"
                      ? "bg-rani-600 text-white"
                      : "text-slate-600"
                  }`}
                >
                  Purchasing Rate
                </button>
              </div>
            </div>

            {loadingAvail && (
              <p className="mt-2 text-xs font-medium text-peacock-700">
                Refreshing live availability for selected dates...
              </p>
            )}

            <div className="mt-4 grid gap-2 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search costume or size (e.g. 24, M)..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-peacock-700 focus:bg-white"
                />
              </div>
              <select
                value={pickerCategory}
                onChange={(e) => setPickerCategory(e.target.value)}
                className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-xs sm:col-span-4"
              >
                <option value="all">All Themes</option>
                {COSTUME_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={pickerSizeCategory}
                onChange={(e) => setPickerSizeCategory(e.target.value)}
                className="rounded-xl border border-ivory-300 bg-ivory-50/70 px-3 py-2 text-xs sm:col-span-3"
              >
                <option value="all">All Sizes</option>
                {SIZE_CATEGORIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {visibleCostumes.map((c) => {
                const totalSelectedForCostume = allocatedByCostume.get(c.id) ?? 0;
                const unavailable = c.available_quantity <= 0;
                const sizeLabel = getSizeLabel(c.size, c.size_label);
                return (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      totalSelectedForCostume > 0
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
                          {getCategoryLabel(c.category)} · Size{" "}
                          <strong className="text-peacock-900">{sizeLabel}</strong> ·{" "}
                          <span className="font-mono-num font-semibold text-peacock-900">
                            Rent {formatINR(c.rent_amount)}
                          </span>{" "}
                          ·{" "}
                          <span className="font-mono-num font-semibold text-rani-700">
                            Buy {formatINR(c.purchase_amount ?? 0)}
                          </span>
                          {customerType === "individual" && (
                            <span className="font-mono-num text-slate-400">
                              {" "}
                              (Dep {formatINR(c.deposit_amount)})
                            </span>
                          )}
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
                            : `${c.available_quantity - totalSelectedForCostume} left of ${c.available_quantity} available`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={totalSelectedForCostume === 0}
                        onClick={() => addOrIncrementCostume(c, -1)}
                        aria-label={`Remove one ${c.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-ivory-300 bg-white text-peacock-900 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-num text-sm font-bold text-peacock-900">
                        {totalSelectedForCostume}
                      </span>
                      <button
                        type="button"
                        disabled={
                          unavailable ||
                          totalSelectedForCostume >= c.available_quantity
                        }
                        onClick={() => addOrIncrementCostume(c, 1)}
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

          {/* Selected Basket with Per-Line Rate Type, Rate Override, Group & Qty */}
          <section className="rounded-2xl border border-ivory-300 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-marigold-600" />
                <h3 className="font-display text-lg font-semibold text-peacock-900">
                  Selected Costumes ({lines.length} lines · {totalCostumeUnits} pcs)
                </h3>
              </div>
            </div>

            {lines.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Use the + buttons above to add costumes for this order.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-ivory-200">
                {lines.map((line) => {
                  const costume = costumeMap.get(line.costume_id);
                  const sizeLabel = costume
                    ? getSizeLabel(costume.size, costume.size_label)
                    : "";
                  return (
                    <div
                      key={line.line_key}
                      className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-peacock-900">
                          {costume?.name || "Costume"}{" "}
                          {sizeLabel && (
                            <span className="font-normal text-slate-500">
                              ({sizeLabel})
                            </span>
                          )}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          {/* Rent vs Purchase switch per line */}
                          <select
                            aria-label="Rate type"
                            value={line.rate_type}
                            onChange={(e) =>
                              updateLineRateType(
                                line.line_key,
                                e.target.value as OrderRateType
                              )
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              line.rate_type === "purchase"
                                ? "border-rani-300 bg-rani-50 text-rani-700"
                                : "border-ivory-300 bg-ivory-50 text-peacock-900"
                            }`}
                          >
                            <option value="rental">Rental</option>
                            <option value="purchase">Purchase</option>
                          </select>

                          {/* Editable unit rate */}
                          <label className="inline-flex items-center gap-1 rounded-lg border border-ivory-300 bg-white px-2 py-0.5">
                            <span className="text-[10px] text-slate-400">₹/pc</span>
                            <input
                              type="number"
                              min={0}
                              value={line.unit_rate}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setLines((prev) =>
                                  prev.map((l) =>
                                    l.line_key === line.line_key
                                      ? { ...l, unit_rate: val }
                                      : l
                                  )
                                );
                              }}
                              className="w-16 font-mono-num text-xs font-semibold text-peacock-900 outline-none"
                            />
                          </label>

                          {/* Group assignment dropdown for school orders */}
                          {customerType === "school" && groups.length > 0 && (
                            <select
                              aria-label="Assign teacher or dance group"
                              value={line.group_key ?? ""}
                              onChange={(e) => {
                                const val = e.target.value || null;
                                setLines((prev) =>
                                  prev.map((l) =>
                                    l.line_key === line.line_key
                                      ? { ...l, group_key: val }
                                      : l
                                  )
                                );
                              }}
                              className="rounded-lg border border-marigold-400/50 bg-marigold-50 px-2 py-1 text-[11px] font-medium text-peacock-900"
                            >
                              <option value="">General / Ungrouped</option>
                              {groups.map((g) => (
                                <option key={g.temp_key} value={g.temp_key}>
                                  {groupNameMap.get(g.temp_key)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.line_key, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-ivory-300 bg-white text-peacock-900"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center font-mono-num font-bold text-peacock-900">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.line_key, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-peacock-900 text-ivory-50"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <span className="min-w-[68px] text-right font-mono-num font-bold text-peacock-900">
                          {formatINR(line.unit_rate * line.quantity)}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) =>
                              prev.filter((l) => l.line_key !== line.line_key)
                            )
                          }
                          aria-label="Remove line"
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
