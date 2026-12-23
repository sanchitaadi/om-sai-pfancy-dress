import type {
  CostumeCategory,
  CostumeSize,
  Order,
  OrderFinancials,
  OrderStatus,
  PaymentMethod,
  PaymentType,
} from "./types";

export const COSTUME_CATEGORIES: Array<{
  value: CostumeCategory;
  label: string;
  shortLabel: string;
  accent: string;
}> = [
  { value: "mythological", label: "Mythological", shortLabel: "Mythology", accent: "#E89B1C" },
  { value: "freedom_fighters", label: "Freedom Fighters", shortLabel: "Freedom", accent: "#D96B27" },
  { value: "folk_dance", label: "Folk Dance", shortLabel: "Folk Dance", accent: "#C91F69" },
  { value: "animals", label: "Animals & Nature", shortLabel: "Animals", accent: "#177E5C" },
  { value: "professions", label: "Professions & Helpers", shortLabel: "Professions", accent: "#1B6B82" },
  { value: "historical", label: "Historical & Royal", shortLabel: "Historical", accent: "#8A1247" },
  { value: "superheroes", label: "Superheroes & Fantasy", shortLabel: "Fantasy", accent: "#3A5BA0" },
  { value: "seasonal_festive", label: "Seasonal & Festive", shortLabel: "Festive", accent: "#C87D10" },
  { value: "other", label: "Other Themes", shortLabel: "Other", accent: "#57606A" },
];

export const COSTUME_SIZES: Array<{ value: CostumeSize; label: string }> = [
  { value: "kids_2_4", label: "Kids 2–4 yrs" },
  { value: "kids_5_7", label: "Kids 5–7 yrs" },
  { value: "kids_8_10", label: "Kids 8–10 yrs" },
  { value: "kids_11_13", label: "Kids 11–13 yrs" },
  { value: "XS", label: "XS" },
  { value: "S", label: "S" },
  { value: "M", label: "M" },
  { value: "L", label: "L" },
  { value: "XL", label: "XL" },
  { value: "XXL", label: "XXL" },
  { value: "free_size", label: "Free Size" },
];

export const ORDER_TIMELINE_STEPS: Array<{
  status: OrderStatus;
  label: string;
  shortLabel: string;
  customerDescription: string;
}> = [
  {
    status: "booked",
    label: "Booked",
    shortLabel: "Booked",
    customerDescription: "Your costumes are reserved in our wardrobe.",
  },
  {
    status: "packed",
    label: "Packed",
    shortLabel: "Packed",
    customerDescription: "Steam-pressed, inspected, and packed with accessories.",
  },
  {
    status: "delivered",
    label: "Delivered / Picked up",
    shortLabel: "Delivered",
    customerDescription: "Showtime! Your costumes have been handed over.",
  },
  {
    status: "returned",
    label: "Returned",
    shortLabel: "Returned",
    customerDescription: "Received back at Om Sai Fancy Dress for inspection.",
  },
  {
    status: "cleaned",
    label: "Cleaned",
    shortLabel: "Cleaned",
    customerDescription: "Sanitized and returned to our show-ready wardrobe.",
  },
  {
    status: "closed",
    label: "Closed",
    shortLabel: "Closed",
    customerDescription: "Settlement complete. Thank you for celebrating with us!",
  },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  booked: {
    label: "Booked",
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
  },
  packed: {
    label: "Packed",
    bg: "bg-orange-50",
    text: "text-orange-800",
    border: "border-orange-200",
  },
  delivered: {
    label: "Delivered / Picked up",
    bg: "bg-teal-50",
    text: "text-teal-900",
    border: "border-teal-200",
  },
  returned: {
    label: "Returned",
    bg: "bg-indigo-50",
    text: "text-indigo-800",
    border: "border-indigo-200",
  },
  cleaned: {
    label: "Cleaned",
    bg: "bg-sky-50",
    text: "text-sky-800",
    border: "border-sky-200",
  },
  closed: {
    label: "Closed",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
  },
};

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  advance: "Booking Advance",
  deposit: "Security Deposit",
  balance: "Balance Rent Payment",
  late_fee: "Late Return Fee",
  damage_charge: "Damage / Loss Charge",
  deposit_refund: "Deposit Refund",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank_transfer: "Bank Transfer",
};

export function getCategoryLabel(category: CostumeCategory): string {
  return COSTUME_CATEGORIES.find((c) => c.value === category)?.label ?? category;
}

export function getSizeLabel(
  size: CostumeSize | string,
  sizeLabel?: string | null
): string {
  if (sizeLabel && sizeLabel.trim()) return sizeLabel.trim();
  return COSTUME_SIZES.find((s) => s.value === size)?.label ?? String(size);
}

export function formatINR(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseDate: string, days: number): string {
  const dt = new Date(`${baseDate}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = iso.length === 10 ? new Date(`${iso}T00:00:00`) : new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeDisplay(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function isOrderOverdue(order: Pick<Order, "status" | "return_date">): boolean {
  if (order.status !== "delivered") return false;
  return order.return_date < todayISO();
}

export function daysOverdue(returnDate: string): number {
  const today = new Date(`${todayISO()}T00:00:00`);
  const ret = new Date(`${returnDate}T00:00:00`);
  const diff = Math.floor((today.getTime() - ret.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

/**
 * Exact TypeScript mirror of SQL public.compute_order_balance(orders)
 */
export function computeOrderFinancials(
  order: Pick<
    Order,
    | "status"
    | "total_rent"
    | "delivery_charge"
    | "deposit_required"
    | "advance_paid"
    | "deposit_paid"
    | "additional_rent_paid"
    | "late_fee"
    | "damage_charge"
    | "deposit_refunded"
  >
): OrderFinancials {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const deliveryCharge = Number(order.delivery_charge || 0);
  const totalCollected = round2(
    (order.advance_paid || 0) +
      (order.deposit_paid || 0) +
      (order.additional_rent_paid || 0)
  );

  if (order.status === "cancelled") {
    return {
      total_collected: totalCollected,
      net_charges: 0,
      balance_due: 0,
      refundable_deposit: round2(Math.max(0, totalCollected - (order.deposit_refunded || 0))),
    };
  }

  if (
    order.status === "booked" ||
    order.status === "packed" ||
    order.status === "delivered"
  ) {
    const charges = round2(
      (order.total_rent || 0) + deliveryCharge + (order.deposit_required || 0)
    );
    return {
      total_collected: totalCollected,
      net_charges: charges,
      balance_due: round2(Math.max(0, charges - totalCollected)),
      refundable_deposit: 0,
    };
  }

  const netCharges = round2(
    (order.total_rent || 0) +
      deliveryCharge +
      (order.late_fee || 0) +
      (order.damage_charge || 0)
  );
  const net = round2(totalCollected - netCharges);
  if (net >= 0) {
    return {
      total_collected: totalCollected,
      net_charges: netCharges,
      balance_due: 0,
      refundable_deposit: round2(Math.max(0, net - (order.deposit_refunded || 0))),
    };
  }
  return {
    total_collected: totalCollected,
    net_charges: netCharges,
    balance_due: round2(Math.abs(net)),
    refundable_deposit: 0,
  };
}

export function getNextAllowedStatuses(
  current: OrderStatus,
  isOwner: boolean
): OrderStatus[] {
  const map: Record<OrderStatus, OrderStatus[]> = {
    booked: ["packed", "delivered", "cancelled"],
    packed: ["delivered", "cancelled"],
    delivered: ["returned", "closed"],
    returned: ["cleaned"],
    cleaned: ["closed"],
    closed: [],
    cancelled: [],
  };
  const next = [...map[current]];
  if (isOwner && current !== "closed" && current !== "cancelled" && !next.includes("cancelled")) {
    next.push("cancelled");
  }
  return next;
}
