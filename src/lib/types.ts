export type AppRole = "owner" | "staff";

export type CostumeCategory =
  | "mythological"
  | "freedom_fighters"
  | "animals"
  | "professions"
  | "folk_dance"
  | "historical"
  | "superheroes"
  | "seasonal_festive"
  | "other";

export type CostumeSize =
  | "kids_2_4"
  | "kids_5_7"
  | "kids_8_10"
  | "kids_11_13"
  | "XS"
  | "S"
  | "M"
  | "L"
  | "XL"
  | "XXL"
  | "free_size";

export type SizeCategory =
  | "toddler"
  | "kids_junior"
  | "kids_senior"
  | "pre_teen"
  | "adult"
  | "free_size"
  | "custom";

export type OrderRateType = "rental" | "purchase";

export type CustomerType = "school" | "individual";

export type OrderStatus =
  | "booked"
  | "packed"
  | "delivered"
  | "returned"
  | "cleaned"
  | "closed"
  | "cancelled";

export type FulfillmentMethod = "pickup" | "delivery";

export type PaymentType =
  | "advance"
  | "deposit"
  | "balance"
  | "late_fee"
  | "damage_charge"
  | "deposit_refund";

export type PaymentMethod = "cash" | "upi" | "card" | "bank_transfer";

export type DeviceKind = "mobile" | "tablet" | "desktop" | "unknown";

export type StockMovementType =
  | "initial"
  | "restock"
  | "sent_to_cleaning"
  | "cleaned"
  | "marked_damaged"
  | "repaired"
  | "marked_lost"
  | "found"
  | "audit_adjustment";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: AppRole;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShopSettings {
  id: number;
  shop_name: string;
  tagline: string;
  public_phone: string;
  whatsapp_number: string;
  invoice_address: string;
  invoice_footer_terms: string;
  default_daily_late_fee: number;
  updated_at: string;
}

export interface Costume {
  id: string;
  sku: string;
  name: string;
  category: CostumeCategory;
  size: CostumeSize;
  size_label?: string | null;
  size_category?: SizeCategory;
  description: string | null;
  photo_url: string | null;
  photo_path: string | null;
  total_quantity: number;
  cleaning_quantity: number;
  damaged_quantity: number;
  lost_quantity: number;
  low_stock_threshold: number;
  rent_amount: number;
  purchase_amount: number;
  deposit_amount: number;
  is_featured: boolean;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CostumeWithAvailability extends Costume {
  available_quantity: number;
  reserved_quantity: number;
  rented_quantity: number;
  active_cleaning_quantity: number;
  is_low_stock: boolean;
}

export interface StockMovement {
  id: string;
  costume_id: string;
  order_id: string | null;
  movement_type: StockMovementType;
  quantity_delta: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_type: CustomerType;
  customer_name: string;
  organization_name: string | null;
  customer_phone: string;
  customer_address: string | null;
  student_names: string | null;
  internal_notes: string | null;
  event_name: string | null;
  event_date: string;
  pickup_date: string;
  return_date: string;
  fulfillment_method: FulfillmentMethod;
  status: OrderStatus;
  subtotal_rent: number;
  discount_amount: number;
  total_rent: number;
  delivery_charge?: number;
  deposit_required: number;
  advance_paid: number;
  deposit_paid: number;
  additional_rent_paid: number;
  late_fee: number;
  damage_charge: number;
  deposit_refunded: number;
  packed_at: string | null;
  delivered_at: string | null;
  returned_at: string | null;
  cleaned_at: string | null;
  closed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderGroup {
  id: string;
  order_id: string;
  group_name: string;
  teacher_name: string | null;
  notes: string | null;
  status: OrderStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  group_id: string | null;
  costume_id: string;
  costume_name_snapshot: string;
  category_snapshot: CostumeCategory;
  size_snapshot: CostumeSize;
  size_label?: string | null;
  quantity: number;
  rate_type: OrderRateType;
  unit_rent: number;
  unit_deposit: number;
  line_rent_total: number;
  line_deposit_total: number;
  is_packed: boolean;
  packed_at: string | null;
  item_status: OrderStatus;
  returned_quantity: number;
  damaged_quantity: number;
  lost_quantity: number;
  created_at: string;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note: string | null;
  changed_by: string | null;
  changed_by_name?: string | null;
  created_at: string;
}

export interface OrderPayment {
  id: string;
  order_id: string;
  payment_type: PaymentType;
  amount: number;
  method: PaymentMethod;
  reference_note: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface TrackingLink {
  id: string;
  order_id: string;
  token: string;
  token_hash: string;
  is_active: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  first_opened_at: string | null;
  last_opened_at: string | null;
  total_views: number;
  created_by: string | null;
  created_at: string;
}

export interface TrackingVisit {
  id: string;
  tracking_link_id: string;
  order_id: string;
  visited_at: string;
  device_type: DeviceKind;
  browser_family: string | null;
  is_first_open: boolean;
}

export interface DashboardNotification {
  id: string;
  type: "tracking_first_open" | "low_stock" | "overdue_order";
  order_id: string | null;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

export interface OrderFinancials {
  total_collected: number;
  net_charges: number;
  balance_due: number;
  refundable_deposit: number;
}

export interface OrderDetail extends Order {
  groups: OrderGroup[];
  items: OrderItem[];
  history: OrderStatusHistory[];
  payments: OrderPayment[];
  tracking_link: TrackingLink | null;
  tracking_visits: TrackingVisit[];
  financials: OrderFinancials;
}

export interface OrderListItem extends Order {
  item_count: number;
  total_units: number;
  financials: OrderFinancials;
  tracking_total_views: number;
  tracking_first_opened_at: string | null;
}

export interface PublicTrackingGroup {
  id: string;
  group_name: string;
  status: OrderStatus;
}

export interface PublicTrackingItem {
  name: string;
  category: CostumeCategory;
  size: string;
  quantity: number;
  rate_type?: OrderRateType;
  is_packed?: boolean;
  item_status?: OrderStatus;
  group_id?: string | null;
  group_name?: string | null;
}

export interface PublicTrackingTimelineEntry {
  status: OrderStatus;
  at: string;
}

export interface PublicTrackingPayload {
  state: "ok" | "expired" | "revoked" | "not_found";
  order_number?: string;
  customer_type?: CustomerType;
  status?: OrderStatus;
  event_name?: string | null;
  event_date?: string;
  pickup_date?: string;
  return_date?: string;
  fulfillment_method?: FulfillmentMethod;
  groups?: PublicTrackingGroup[];
  items?: PublicTrackingItem[];
  timeline?: PublicTrackingTimelineEntry[];
  total_rent?: number;
  deposit_required?: number;
  balance_due?: number;
  refundable_deposit?: number;
  expires_at?: string | null;
  shop_name: string;
  shop_phone: string;
  shop_whatsapp: string;
}

export interface ShowcaseCostume {
  id: string;
  name: string;
  category: CostumeCategory;
  size: CostumeSize;
  rent_amount: number;
  photo_url: string | null;
  description: string | null;
}

export interface OwnerReportSummary {
  period_start: string;
  period_end: string;
  total_orders: number;
  school_orders: number;
  individual_orders: number;
  cancelled_orders: number;
  gross_rent_booked: number;
  total_collected: number;
  deposits_currently_held: number;
  pending_balances: number;
  total_late_fees: number;
  total_damage_charges: number;
  total_deposit_refunded: number;
  top_costumes: Array<{
    costume_id: string;
    name: string;
    category: CostumeCategory;
    size: CostumeSize;
    units_booked: number;
    rent_generated: number;
  }>;
  category_breakdown: Array<{
    category: CostumeCategory;
    units_booked: number;
    rent_generated: number;
  }>;
}
