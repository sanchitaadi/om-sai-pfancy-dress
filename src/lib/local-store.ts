import crypto from "crypto";
import { EventEmitter } from "events";
import fs from "fs";
import path from "path";
import {
  addDaysISO,
  computeOrderFinancials,
  getNextAllowedStatuses,
  todayISO,
} from "./constants";
import { generateTrackingToken, hashToken } from "./security";
import { autoCategorizeSize, formatSizeDisplay, mapSizeToLegacyEnum } from "./sizing";
import type {
  AppRole,
  Costume,
  CostumeCategory,
  CostumeSize,
  CostumeWithAvailability,
  CustomerType,
  DashboardNotification,
  DeviceKind,
  FulfillmentMethod,
  Order,
  OrderDetail,
  OrderGroup,
  OrderItem,
  OrderListItem,
  OrderPayment,
  OrderRateType,
  OrderStatus,
  OrderStatusHistory,
  OwnerReportSummary,
  PaymentMethod,
  PaymentType,
  Profile,
  PublicTrackingPayload,
  ShopSettings,
  ShowcaseCostume,
  SizeCategory,
  StockMovement,
  StockMovementType,
  TrackingLink,
  TrackingVisit,
} from "./types";

interface LocalUserRecord extends Profile {
  password_hash: string;
}

interface RateBucket {
  count: number;
  windowStart: number;
}

interface LocalDatabase {
  orderSeq: number;
  users: LocalUserRecord[];
  shop_settings: ShopSettings;
  costumes: Costume[];
  stock_movements: StockMovement[];
  orders: Order[];
  order_groups: OrderGroup[];
  order_items: OrderItem[];
  order_status_history: OrderStatusHistory[];
  order_payments: OrderPayment[];
  tracking_links: TrackingLink[];
  tracking_visits: TrackingVisit[];
  dashboard_notifications: DashboardNotification[];
}

const DB_PATH = path.join(process.cwd(), ".local-demo-db.json");
const SESSION_SECRET =
  process.env.TRACKING_IP_SALT || "om-sai-fancy-dress-dev-session-secret-v1";
export const DEV_SESSION_COOKIE = "osfd_dev_session";

const globalForLocal = globalThis as unknown as {
  __osfdEvents?: EventEmitter;
  __osfdRateBuckets?: Map<string, RateBucket>;
  __osfdBookingMutex?: Promise<void>;
};

export const localNotificationBus =
  globalForLocal.__osfdEvents ?? (globalForLocal.__osfdEvents = new EventEmitter());
localNotificationBus.setMaxListeners(50);

const rateBuckets =
  globalForLocal.__osfdRateBuckets ??
  (globalForLocal.__osfdRateBuckets = new Map<string, RateBucket>());

export function hashPassword(password: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`pwd:${password}`)
    .digest("hex");
}

export function createDevSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDevSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string };
    return typeof parsed.uid === "string" ? parsed.uid : null;
  } catch {
    return null;
  }
}

/**
 * Serialized async lock mirroring Postgres `SELECT ... FROM costumes ORDER BY id FOR UPDATE`
 */
async function withBookingLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = globalForLocal.__osfdBookingMutex ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((res) => {
    release = res;
  });
  globalForLocal.__osfdBookingMutex = prev.then(() => next);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function buildInitialSeed(): LocalDatabase {
  const now = new Date().toISOString();
  const today = todayISO();

  const ownerId = "11111111-1111-4111-8111-111111111111";
  const staffId = "22222222-2222-4222-8222-222222222222";

  const users: LocalUserRecord[] = [
    {
      id: ownerId,
      full_name: "Rajesh Sharma",
      email: "owner@omsaifancydress.in",
      phone: "+91 98200 45108",
      role: "owner",
      is_active: true,
      created_by: null,
      created_at: now,
      updated_at: now,
      password_hash: hashPassword("Owner@1234"),
    },
    {
      id: staffId,
      full_name: "Meena Kulkarni",
      email: "staff@omsaifancydress.in",
      phone: "+91 98200 45109",
      role: "staff",
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
      password_hash: hashPassword("Staff@1234"),
    },
  ];

  const costumes: Costume[] = [
    {
      id: "c0000001-0000-4000-8000-000000000001",
      sku: "OSFD-MYTH-001",
      name: "Bal Krishna Pitambar Set",
      category: "mythological",
      size: "kids_5_7",
      size_label: "Kids 5–7 yrs",
      size_category: "kids_junior",
      description:
        "Marigold silk dhoti, peacock-blue velvet patka, ornate mukut crown with morpankh, bansuri flute & pearl mala.",
      photo_url: "/costumes/krishna.svg",
      photo_path: null,
      total_quantity: 12,
      cleaning_quantity: 1,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 3,
      rent_amount: 350,
      purchase_amount: 1400,
      deposit_amount: 500,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000002",
      sku: "OSFD-MYTH-002",
      name: "Radha Rani Mirror-Work Lehenga",
      category: "mythological",
      size: "kids_5_7",
      size_label: "Kids 5–7 yrs",
      size_category: "kids_junior",
      description:
        "Rani pink & marigold embroidered lehenga choli with sheer zari odhani, matha patti & kundan bangles.",
      photo_url: "/costumes/radha.svg",
      photo_path: null,
      total_quantity: 10,
      cleaning_quantity: 0,
      damaged_quantity: 1,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 380,
      purchase_amount: 1520,
      deposit_amount: 500,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000003",
      sku: "OSFD-FREE-001",
      name: "Rani Lakshmibai Warrior Navvari",
      category: "freedom_fighters",
      size: "kids_8_10",
      size_label: "Kids 8–10 yrs",
      size_category: "kids_senior",
      description:
        "Royal crimson-rani Kashta saree drape with gold zari border, velvet pheta turban, toy talwar & brass shield.",
      photo_url: "/costumes/lakshmibai.svg",
      photo_path: null,
      total_quantity: 8,
      cleaning_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 420,
      purchase_amount: 1680,
      deposit_amount: 600,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000004",
      sku: "OSFD-FREE-002",
      name: "Shaheed Bhagat Singh Khadi Ensemble",
      category: "freedom_fighters",
      size: "kids_8_10",
      size_label: "Kids 8–10 yrs",
      size_category: "kids_senior",
      description:
        "Crisp ivory shirt & trousers with vintage woollen waistcoat, signature felt trilby hat & theatrical moustache.",
      photo_url: "/costumes/bhagatsingh.svg",
      photo_path: null,
      total_quantity: 9,
      cleaning_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 1,
      low_stock_threshold: 2,
      rent_amount: 300,
      purchase_amount: 1200,
      deposit_amount: 400,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000005",
      sku: "OSFD-FOLK-001",
      name: "Kathiyawadi Garba Chaniya Choli",
      category: "folk_dance",
      size: "kids_11_13",
      size_label: "Kids 11–13 yrs",
      size_category: "pre_teen",
      description:
        "Wide-flare peacock & rani pink mirror-work chaniya choli with kodi shell trim, dandiya sticks & oxidised payal.",
      photo_url: "/costumes/garba.svg",
      photo_path: null,
      total_quantity: 15,
      cleaning_quantity: 2,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 3,
      rent_amount: 450,
      purchase_amount: 1800,
      deposit_amount: 600,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000006",
      sku: "OSFD-FOLK-002",
      name: "Classical Bharatanatyam Silk Costume",
      category: "folk_dance",
      size: "S",
      size_label: "S",
      size_category: "adult",
      description:
        "Temple-border peacock blue & marigold stitched fan costume with waist oddiyanam & ghungroo pair.",
      photo_url: "/costumes/bharatanatyam.svg",
      photo_path: null,
      total_quantity: 6,
      cleaning_quantity: 0,
      damaged_quantity: 1,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 550,
      purchase_amount: 2200,
      deposit_amount: 800,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000007",
      sku: "OSFD-ANIM-001",
      name: "Royal Bengal Tiger Plush Jumpsuit",
      category: "animals",
      size: "kids_2_4",
      size_label: "Kids 2–4 yrs",
      size_category: "toddler",
      description:
        "Soft breathable fleece jumpsuit with sculpted hood, cushioned paws & stitched striped tail for nursery skits.",
      photo_url: "/costumes/tiger.svg",
      photo_path: null,
      total_quantity: 5,
      cleaning_quantity: 1,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 280,
      purchase_amount: 1120,
      deposit_amount: 400,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000008",
      sku: "OSFD-PROF-001",
      name: "ISRO Space Explorer Astronaut Suit",
      category: "professions",
      size: "kids_8_10",
      size_label: "Kids 8–10 yrs",
      size_category: "kids_senior",
      description:
        "Ivory flight jumpsuit with metallic gold mission patches, utility harness & tinted visor helmet.",
      photo_url: "/costumes/astronaut.svg",
      photo_path: null,
      total_quantity: 4,
      cleaning_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 400,
      purchase_amount: 1600,
      deposit_amount: 600,
      is_featured: true,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000009",
      sku: "OSFD-HIST-001",
      name: "Chhatrapati Shivaji Maharaj Royal Attire",
      category: "historical",
      size: "kids_11_13",
      size_label: "Kids 11–13 yrs",
      size_category: "pre_teen",
      description:
        "Ivory & marigold brocade angarkha with velvet jiretop headgear, pearl kantha & ceremonial sword prop.",
      photo_url: "/costumes/maharaja.svg",
      photo_path: null,
      total_quantity: 3,
      cleaning_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 500,
      purchase_amount: 2000,
      deposit_amount: 750,
      is_featured: false,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
    {
      id: "c0000001-0000-4000-8000-000000000010",
      sku: "OSFD-MYTH-003",
      name: "Lord Hanuman Veer Set",
      category: "mythological",
      size: "M",
      size_label: "M",
      size_category: "adult",
      description:
        "Saffron silk dhoti, padded chest armor, golden mukut, plush tail & lightweight stage gada.",
      photo_url: "/costumes/hanuman.svg",
      photo_path: null,
      total_quantity: 2,
      cleaning_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      low_stock_threshold: 2,
      rent_amount: 450,
      purchase_amount: 1800,
      deposit_amount: 600,
      is_featured: false,
      is_active: true,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    },
  ];

  const order1Id = "a0000001-0000-4000-8000-000000000001";
  const order2Id = "a0000001-0000-4000-8000-000000000002";
  const order3Id = "a0000001-0000-4000-8000-000000000003";
  const order4Id = "a0000001-0000-4000-8000-000000000004";
  const order5Id = "a0000001-0000-4000-8000-000000000005";

  const orders: Order[] = [
    {
      id: order1Id,
      order_number: "OSFD-2026-1001",
      customer_type: "school",
      customer_name: "Mrs. Sunita Deshmukh",
      organization_name: "Vidya Mandir Public School",
      customer_phone: "+91 98221 11402",
      customer_address: "Plot 22, Baner Road, Pune 411045",
      student_names: "Aarav (Krishna), Diya (Radha), Kabir (Krishna), Ananya (Radha), Vivaan (Krishna)",
      internal_notes: "Teacher requested extra safety pins and spare peacock feathers in packet.",
      event_name: "Annual Cultural Day",
      event_date: addDaysISO(today, 1),
      pickup_date: today,
      return_date: addDaysISO(today, 2),
      fulfillment_method: "pickup",
      status: "packed",
      subtotal_rent: 1810,
      discount_amount: 110,
      total_rent: 1700,
      deposit_required: 2500,
      advance_paid: 1000,
      deposit_paid: 2500,
      additional_rent_paid: 0,
      late_fee: 0,
      damage_charge: 0,
      deposit_refunded: 0,
      packed_at: now,
      delivered_at: null,
      returned_at: null,
      cleaned_at: null,
      closed_at: null,
      cancelled_at: null,
      cancel_reason: null,
      created_by: staffId,
      updated_by: staffId,
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      updated_at: now,
    },
    {
      id: order2Id,
      order_number: "OSFD-2026-1002",
      customer_type: "individual",
      customer_name: "Priya Joshi",
      organization_name: null,
      customer_phone: "+91 98501 77820",
      customer_address: "Flat 402, Lotus Residency, Kothrud, Pune",
      student_names: "Rhea Joshi (Class 4)",
      internal_notes: "Collect remaining balance via UPI on delivery.",
      event_name: "Independence Day Fancy Dress",
      event_date: today,
      pickup_date: addDaysISO(today, -1),
      return_date: today,
      fulfillment_method: "delivery",
      status: "delivered",
      subtotal_rent: 420,
      discount_amount: 0,
      total_rent: 420,
      deposit_required: 600,
      advance_paid: 420,
      deposit_paid: 600,
      additional_rent_paid: 0,
      late_fee: 0,
      damage_charge: 0,
      deposit_refunded: 0,
      packed_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      delivered_at: new Date(Date.now() - 86400000).toISOString(),
      returned_at: null,
      cleaned_at: null,
      closed_at: null,
      cancelled_at: null,
      cancel_reason: null,
      created_by: staffId,
      updated_by: staffId,
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      updated_at: now,
    },
    {
      id: order3Id,
      order_number: "OSFD-2026-1003",
      customer_type: "school",
      customer_name: "Mr. Vivek Patil",
      organization_name: "St. Mira High School",
      customer_phone: "+91 97654 22190",
      customer_address: "MG Road, Camp, Pune 411001",
      student_names: "Grade 6 Folk Dance Troupe (8 students)",
      internal_notes: "OVERDUE — called teacher yesterday, promised drop-off by evening.",
      event_name: "Inter-School Folk Competition",
      event_date: addDaysISO(today, -3),
      pickup_date: addDaysISO(today, -4),
      return_date: addDaysISO(today, -2),
      fulfillment_method: "pickup",
      status: "delivered",
      subtotal_rent: 3600,
      discount_amount: 200,
      total_rent: 3400,
      deposit_required: 4800,
      advance_paid: 2000,
      deposit_paid: 4800,
      additional_rent_paid: 1400,
      late_fee: 0,
      damage_charge: 0,
      deposit_refunded: 0,
      packed_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      delivered_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      returned_at: null,
      cleaned_at: null,
      closed_at: null,
      cancelled_at: null,
      cancel_reason: null,
      created_by: ownerId,
      updated_by: ownerId,
      created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
      updated_at: now,
    },
    {
      id: order4Id,
      order_number: "OSFD-2026-1004",
      customer_type: "individual",
      customer_name: "Amitabh Kulkarni",
      organization_name: null,
      customer_phone: "+91 99220 33411",
      customer_address: "Bungalow 9, Prabhat Road, Pune",
      student_names: "Vedant (Astronaut)",
      internal_notes: "New booking — tracking link has NOT been opened yet.",
      event_name: "Science Week Parade",
      event_date: addDaysISO(today, 3),
      pickup_date: addDaysISO(today, 2),
      return_date: addDaysISO(today, 4),
      fulfillment_method: "pickup",
      status: "booked",
      subtotal_rent: 400,
      discount_amount: 0,
      total_rent: 400,
      deposit_required: 600,
      advance_paid: 200,
      deposit_paid: 0,
      additional_rent_paid: 0,
      late_fee: 0,
      damage_charge: 0,
      deposit_refunded: 0,
      packed_at: null,
      delivered_at: null,
      returned_at: null,
      cleaned_at: null,
      closed_at: null,
      cancelled_at: null,
      cancel_reason: null,
      created_by: staffId,
      updated_by: staffId,
      created_at: now,
      updated_at: now,
    },
    {
      id: order5Id,
      order_number: "OSFD-2026-1005",
      customer_type: "individual",
      customer_name: "Neha Gokhale",
      organization_name: null,
      customer_phone: "+91 98901 66712",
      customer_address: "Aundh, Pune",
      student_names: "Ira (Tiger)",
      internal_notes: "Settled cleanly. Deposit refunded via UPI.",
      event_name: "Jungle Theme Day",
      event_date: addDaysISO(today, -6),
      pickup_date: addDaysISO(today, -7),
      return_date: addDaysISO(today, -5),
      fulfillment_method: "pickup",
      status: "closed",
      subtotal_rent: 280,
      discount_amount: 0,
      total_rent: 280,
      deposit_required: 400,
      advance_paid: 280,
      deposit_paid: 400,
      additional_rent_paid: 0,
      late_fee: 0,
      damage_charge: 0,
      deposit_refunded: 400,
      packed_at: new Date(Date.now() - 86400000 * 7).toISOString(),
      delivered_at: new Date(Date.now() - 86400000 * 7).toISOString(),
      returned_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      cleaned_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      closed_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      cancelled_at: null,
      cancel_reason: null,
      created_by: ownerId,
      updated_by: ownerId,
      created_at: new Date(Date.now() - 86400000 * 8).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
  ];

  const order_items: OrderItem[] = [
    {
      id: "b0000001-0000-4000-8000-000000000001",
      order_id: order1Id,
      group_id: null,
      costume_id: costumes[0].id,
      costume_name_snapshot: costumes[0].name,
      category_snapshot: costumes[0].category,
      size_snapshot: costumes[0].size,
      size_label: costumes[0].size_label,
      quantity: 3,
      rate_type: "rental",
      unit_rent: 350,
      unit_deposit: 0,
      line_rent_total: 1050,
      line_deposit_total: 0,
      is_packed: true,
      packed_at: now,
      item_status: "packed",
      returned_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
    {
      id: "b0000001-0000-4000-8000-000000000002",
      order_id: order1Id,
      group_id: null,
      costume_id: costumes[1].id,
      costume_name_snapshot: costumes[1].name,
      category_snapshot: costumes[1].category,
      size_snapshot: costumes[1].size,
      size_label: costumes[1].size_label,
      quantity: 2,
      rate_type: "rental",
      unit_rent: 380,
      unit_deposit: 0,
      line_rent_total: 760,
      line_deposit_total: 0,
      is_packed: true,
      packed_at: now,
      item_status: "packed",
      returned_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
    {
      id: "b0000001-0000-4000-8000-000000000003",
      order_id: order2Id,
      group_id: null,
      costume_id: costumes[2].id,
      costume_name_snapshot: costumes[2].name,
      category_snapshot: costumes[2].category,
      size_snapshot: costumes[2].size,
      size_label: costumes[2].size_label,
      quantity: 1,
      rate_type: "rental",
      unit_rent: 420,
      unit_deposit: 600,
      line_rent_total: 420,
      line_deposit_total: 600,
      is_packed: true,
      packed_at: now,
      item_status: "delivered",
      returned_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
    {
      id: "b0000001-0000-4000-8000-000000000004",
      order_id: order3Id,
      group_id: null,
      costume_id: costumes[4].id,
      costume_name_snapshot: costumes[4].name,
      category_snapshot: costumes[4].category,
      size_snapshot: costumes[4].size,
      size_label: costumes[4].size_label,
      quantity: 8,
      rate_type: "rental",
      unit_rent: 450,
      unit_deposit: 0,
      line_rent_total: 3600,
      line_deposit_total: 0,
      is_packed: true,
      packed_at: now,
      item_status: "delivered",
      returned_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
    {
      id: "b0000001-0000-4000-8000-000000000005",
      order_id: order4Id,
      group_id: null,
      costume_id: costumes[7].id,
      costume_name_snapshot: costumes[7].name,
      category_snapshot: costumes[7].category,
      size_snapshot: costumes[7].size,
      size_label: costumes[7].size_label,
      quantity: 1,
      rate_type: "rental",
      unit_rent: 400,
      unit_deposit: 600,
      line_rent_total: 400,
      line_deposit_total: 600,
      is_packed: false,
      packed_at: null,
      item_status: "booked",
      returned_quantity: 0,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
    {
      id: "b0000001-0000-4000-8000-000000000006",
      order_id: order5Id,
      group_id: null,
      costume_id: costumes[6].id,
      costume_name_snapshot: costumes[6].name,
      category_snapshot: costumes[6].category,
      size_snapshot: costumes[6].size,
      size_label: costumes[6].size_label,
      quantity: 1,
      rate_type: "rental",
      unit_rent: 280,
      unit_deposit: 400,
      line_rent_total: 280,
      line_deposit_total: 400,
      is_packed: true,
      packed_at: now,
      item_status: "closed",
      returned_quantity: 1,
      damaged_quantity: 0,
      lost_quantity: 0,
      created_at: now,
    },
  ];

  const tok1 = "osfd_demo_packed_K9mR3vX7pQ2wN8zL4cT6bY1hJ5sF0aE";
  const tok2 = "osfd_demo_delivered_M4nW8qZ2vR7kP1xC6jH9tB3yL5dG";
  const tok3 = "osfd_demo_overdue_P7sV2bN9kX4mQ8wL1cR6zT3hJ5fY0uK";
  const tok4 = "osfd_demo_unopened_Q2wE5rT8yU1iO4pA7sD0fG3hJ6kL9zX";
  const tok5 = "osfd_demo_closed_Z9xC6vB3nM0aS7dF4gH1jK8lP5qW2eR";

  const tracking_links: TrackingLink[] = [
    {
      id: "t0000001-0000-4000-8000-000000000001",
      order_id: order1Id,
      token: tok1,
      token_hash: hashToken(tok1),
      is_active: true,
      expires_at: null,
      revoked_at: null,
      revoked_by: null,
      first_opened_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      last_opened_at: new Date(Date.now() - 3600000 * 1).toISOString(),
      total_views: 3,
      created_by: staffId,
      created_at: orders[0].created_at,
    },
    {
      id: "t0000001-0000-4000-8000-000000000002",
      order_id: order2Id,
      token: tok2,
      token_hash: hashToken(tok2),
      is_active: true,
      expires_at: null,
      revoked_at: null,
      revoked_by: null,
      first_opened_at: new Date(Date.now() - 86400000).toISOString(),
      last_opened_at: new Date(Date.now() - 7200000).toISOString(),
      total_views: 2,
      created_by: staffId,
      created_at: orders[1].created_at,
    },
    {
      id: "t0000001-0000-4000-8000-000000000003",
      order_id: order3Id,
      token: tok3,
      token_hash: hashToken(tok3),
      is_active: true,
      expires_at: null,
      revoked_at: null,
      revoked_by: null,
      first_opened_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      last_opened_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      total_views: 4,
      created_by: ownerId,
      created_at: orders[2].created_at,
    },
    {
      id: "t0000001-0000-4000-8000-000000000004",
      order_id: order4Id,
      token: tok4,
      token_hash: hashToken(tok4),
      is_active: true,
      expires_at: null,
      revoked_at: null,
      revoked_by: null,
      first_opened_at: null,
      last_opened_at: null,
      total_views: 0,
      created_by: staffId,
      created_at: orders[3].created_at,
    },
    {
      id: "t0000001-0000-4000-8000-000000000005",
      order_id: order5Id,
      token: tok5,
      token_hash: hashToken(tok5),
      is_active: true,
      expires_at: new Date(Date.now() + 86400000 * 26).toISOString(),
      revoked_at: null,
      revoked_by: null,
      first_opened_at: new Date(Date.now() - 86400000 * 6).toISOString(),
      last_opened_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      total_views: 2,
      created_by: ownerId,
      created_at: orders[4].created_at,
    },
  ];

  const order_status_history: OrderStatusHistory[] = [
    {
      id: crypto.randomUUID(),
      order_id: order1Id,
      from_status: null,
      to_status: "booked",
      note: "School annual day group order confirmed.",
      changed_by: staffId,
      created_at: orders[0].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order1Id,
      from_status: "booked",
      to_status: "packed",
      note: "All 5 sets steamed, tagged, and packed in garment bags.",
      changed_by: staffId,
      created_at: now,
    },
    {
      id: crypto.randomUUID(),
      order_id: order2Id,
      from_status: null,
      to_status: "booked",
      note: "Booked for school competition.",
      changed_by: staffId,
      created_at: orders[1].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order2Id,
      from_status: "booked",
      to_status: "packed",
      note: "Packed with sword and shield props.",
      changed_by: staffId,
      created_at: orders[1].packed_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order2Id,
      from_status: "packed",
      to_status: "delivered",
      note: "Handed over to parent.",
      changed_by: staffId,
      created_at: orders[1].delivered_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      from_status: null,
      to_status: "booked",
      note: "Bulk Garba order.",
      changed_by: ownerId,
      created_at: orders[2].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      from_status: "booked",
      to_status: "packed",
      note: "8 sets packed with dandiya sticks.",
      changed_by: ownerId,
      created_at: orders[2].packed_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      from_status: "packed",
      to_status: "delivered",
      note: "Picked up by school coordinator.",
      changed_by: ownerId,
      created_at: orders[2].delivered_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order4Id,
      from_status: null,
      to_status: "booked",
      note: "Booked at counter.",
      changed_by: staffId,
      created_at: orders[3].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: null,
      to_status: "booked",
      note: "Booked",
      changed_by: ownerId,
      created_at: orders[4].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: "booked",
      to_status: "packed",
      note: "Packed",
      changed_by: ownerId,
      created_at: orders[4].packed_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: "packed",
      to_status: "delivered",
      note: "Picked up",
      changed_by: ownerId,
      created_at: orders[4].delivered_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: "delivered",
      to_status: "returned",
      note: "Returned in pristine condition.",
      changed_by: ownerId,
      created_at: orders[4].returned_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: "returned",
      to_status: "cleaned",
      note: "Sanitized and aired.",
      changed_by: ownerId,
      created_at: orders[4].cleaned_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      from_status: "cleaned",
      to_status: "closed",
      note: "Deposit refunded in full.",
      changed_by: ownerId,
      created_at: orders[4].closed_at!,
    },
  ];

  const order_payments: OrderPayment[] = [
    {
      id: crypto.randomUUID(),
      order_id: order1Id,
      payment_type: "advance",
      amount: 1000,
      method: "upi",
      reference_note: "UPI #421098",
      recorded_by: staffId,
      created_at: orders[0].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order1Id,
      payment_type: "deposit",
      amount: 2500,
      method: "cash",
      reference_note: "Security deposit collected",
      recorded_by: staffId,
      created_at: orders[0].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order2Id,
      payment_type: "advance",
      amount: 420,
      method: "upi",
      reference_note: "Full rent paid",
      recorded_by: staffId,
      created_at: orders[1].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order2Id,
      payment_type: "deposit",
      amount: 600,
      method: "cash",
      reference_note: "Security deposit",
      recorded_by: staffId,
      created_at: orders[1].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      payment_type: "advance",
      amount: 2000,
      method: "bank_transfer",
      reference_note: "School NEFT",
      recorded_by: ownerId,
      created_at: orders[2].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      payment_type: "deposit",
      amount: 4800,
      method: "cash",
      reference_note: "School deposit",
      recorded_by: ownerId,
      created_at: orders[2].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order3Id,
      payment_type: "balance",
      amount: 1400,
      method: "upi",
      reference_note: "Balance settled at pickup",
      recorded_by: ownerId,
      created_at: orders[2].delivered_at!,
    },
    {
      id: crypto.randomUUID(),
      order_id: order4Id,
      payment_type: "advance",
      amount: 200,
      method: "cash",
      reference_note: "Booking token advance",
      recorded_by: staffId,
      created_at: orders[3].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      payment_type: "advance",
      amount: 280,
      method: "upi",
      reference_note: "Full rent",
      recorded_by: ownerId,
      created_at: orders[4].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      payment_type: "deposit",
      amount: 400,
      method: "upi",
      reference_note: "Deposit",
      recorded_by: ownerId,
      created_at: orders[4].created_at,
    },
    {
      id: crypto.randomUUID(),
      order_id: order5Id,
      payment_type: "deposit_refund",
      amount: 400,
      method: "upi",
      reference_note: "Full refund on clean return",
      recorded_by: ownerId,
      created_at: orders[4].closed_at!,
    },
  ];

  const tracking_visits: TrackingVisit[] = [
    {
      id: crypto.randomUUID(),
      tracking_link_id: tracking_links[0].id,
      order_id: order1Id,
      visited_at: tracking_links[0].first_opened_at!,
      device_type: "mobile",
      browser_family: "Chrome",
      is_first_open: true,
    },
    {
      id: crypto.randomUUID(),
      tracking_link_id: tracking_links[0].id,
      order_id: order1Id,
      visited_at: tracking_links[0].last_opened_at!,
      device_type: "mobile",
      browser_family: "Chrome",
      is_first_open: false,
    },
  ];

  const dashboard_notifications: DashboardNotification[] = [
    {
      id: crypto.randomUUID(),
      type: "tracking_first_open",
      order_id: order1Id,
      title: "Tracking link opened: OSFD-2026-1001",
      body: "Vidya Mandir Public School opened their order tracking page (mobile).",
      metadata: { order_number: "OSFD-2026-1001", device_type: "mobile" },
      is_read: false,
      created_at: tracking_links[0].first_opened_at!,
    },
  ];

  return {
    orderSeq: 1005,
    users,
    shop_settings: {
      id: 1,
      shop_name: "Om Sai Fancy Dress",
      tagline: "Stage-Ready Costumes for Schools & Celebrations",
      public_phone: "+91 98200 45108",
      whatsapp_number: "919820045108",
      invoice_address:
        "Shop 14, Natraj Theatre Lane, Near Gandhi Chowk, Pune 411004",
      invoice_footer_terms:
        "Please return costumes with all accessories on or before the return date. Security deposit is refunded upon inspection after deducting any late fee or damage charges.",
      default_daily_late_fee: 50,
      updated_at: now,
    },
    costumes,
    stock_movements: [],
    orders,
    order_groups: [],
    order_items,
    order_status_history,
    order_payments,
    tracking_links,
    tracking_visits,
    dashboard_notifications,
  };
}

function readDb(): LocalDatabase {
  if (!fs.existsSync(DB_PATH)) {
    const seed = buildInitialSeed();
    writeDb(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    return JSON.parse(raw) as LocalDatabase;
  } catch {
    const seed = buildInitialSeed();
    writeDb(seed);
    return seed;
  }
}

function writeDb(db: LocalDatabase): void {
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

function stripPassword(user: LocalUserRecord): Profile {
  const { password_hash: _ignored, ...profile } = user;
  void _ignored;
  return profile;
}

export const localDb = {
  // ---------------- AUTH & USERS ----------------
  authenticate(email: string, password: string): Profile | null {
    const db = readDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!user || !user.is_active) return null;
    if (user.password_hash !== hashPassword(password)) return null;
    return stripPassword(user);
  },

  getUserById(userId: string): Profile | null {
    const db = readDb();
    const user = db.users.find((u) => u.id === userId && u.is_active);
    return user ? stripPassword(user) : null;
  },

  listUsers(): Profile[] {
    const db = readDb();
    return db.users
      .map(stripPassword)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  },

  createUser(input: {
    full_name: string;
    email: string;
    phone?: string | null;
    password: string;
    role: AppRole;
    created_by: string;
  }): Profile {
    const db = readDb();
    const emailNorm = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === emailNorm)) {
      throw new Error("An account with this email already exists.");
    }
    const now = new Date().toISOString();
    const user: LocalUserRecord = {
      id: crypto.randomUUID(),
      full_name: input.full_name.trim(),
      email: emailNorm,
      phone: input.phone?.trim() || null,
      role: input.role,
      is_active: true,
      created_by: input.created_by,
      created_at: now,
      updated_at: now,
      password_hash: hashPassword(input.password),
    };
    db.users.push(user);
    writeDb(db);
    return stripPassword(user);
  },

  updateUser(
    targetId: string,
    updates: {
      full_name?: string;
      phone?: string | null;
      role?: AppRole;
      is_active?: boolean;
      password?: string;
    }
  ): Profile {
    const db = readDb();
    const idx = db.users.findIndex((u) => u.id === targetId);
    if (idx === -1) throw new Error("User not found.");
    const current = db.users[idx];

    const nextRole = updates.role ?? current.role;
    const nextActive = updates.is_active ?? current.is_active;

    if (current.role === "owner" && current.is_active && (nextRole !== "owner" || !nextActive)) {
      const otherActiveOwners = db.users.filter(
        (u) => u.id !== targetId && u.role === "owner" && u.is_active
      );
      if (otherActiveOwners.length === 0) {
        throw new Error("Cannot demote or deactivate the last active Owner account.");
      }
    }

    const updated: LocalUserRecord = {
      ...current,
      full_name: updates.full_name?.trim() || current.full_name,
      phone: updates.phone !== undefined ? updates.phone?.trim() || null : current.phone,
      role: nextRole,
      is_active: nextActive,
      password_hash: updates.password ? hashPassword(updates.password) : current.password_hash,
      updated_at: new Date().toISOString(),
    };
    db.users[idx] = updated;
    writeDb(db);
    return stripPassword(updated);
  },

  // ---------------- SHOP SETTINGS ----------------
  getShopSettings(): ShopSettings {
    return readDb().shop_settings;
  },

  updateShopSettings(updates: Partial<ShopSettings>): ShopSettings {
    const db = readDb();
    db.shop_settings = {
      ...db.shop_settings,
      ...updates,
      id: 1,
      updated_at: new Date().toISOString(),
    };
    writeDb(db);
    return db.shop_settings;
  },

  // ---------------- COSTUMES & AVAILABILITY ----------------
  listCostumesWithAvailability(
    startDate: string,
    endDate: string,
    excludeOrderId?: string
  ): CostumeWithAvailability[] {
    const db = readDb();
    const today = todayISO();

    return db.costumes
      .filter((c) => c.is_active)
      .map((c) => {
        let reserved = 0;
        let rented = 0;
        let returnedCleaning = 0;

        for (const item of db.order_items) {
          if (item.costume_id !== c.id) continue;
          const order = db.orders.find((o) => o.id === item.order_id);
          if (!order) continue;
          if (excludeOrderId && order.id === excludeOrderId) continue;
          if (!["booked", "packed", "delivered", "returned"].includes(order.status)) {
            continue;
          }

          const effectiveEnd =
            order.status === "delivered" || order.status === "returned"
              ? order.return_date > today
                ? order.return_date
                : today
              : order.return_date;

          if (!rangesOverlap(order.pickup_date, effectiveEnd, startDate, endDate)) {
            continue;
          }

          if (order.status === "booked" || order.status === "packed") {
            reserved += item.quantity;
          } else if (order.status === "delivered") {
            rented += item.quantity;
          } else if (order.status === "returned") {
            returnedCleaning += item.quantity;
          }
        }

        const immediateManualCleaning = startDate <= today ? c.cleaning_quantity : 0;
        const available = Math.max(
          0,
          c.total_quantity -
            c.damaged_quantity -
            c.lost_quantity -
            reserved -
            rented -
            returnedCleaning -
            immediateManualCleaning
        );

        return {
          ...c,
          available_quantity: available,
          reserved_quantity: reserved,
          rented_quantity: rented,
          active_cleaning_quantity: c.cleaning_quantity + returnedCleaning,
          is_low_stock: available <= c.low_stock_threshold,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  getCostumeDetail(id: string) {
    const db = readDb();
    const today = todayISO();
    const availability = this.listCostumesWithAvailability(today, today).find(
      (c) => c.id === id
    );
    if (!availability) return null;

    const upcomingBookings = db.order_items
      .filter((oi) => oi.costume_id === id)
      .map((oi) => {
        const o = db.orders.find((ord) => ord.id === oi.order_id);
        if (!o || o.status === "cancelled" || o.status === "closed") return null;
        return {
          order_id: o.id,
          order_number: o.order_number,
          customer_label: o.organization_name || o.customer_name,
          status: o.status,
          pickup_date: o.pickup_date,
          return_date: o.return_date,
          quantity: oi.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));

    const movements = db.stock_movements
      .filter((m) => m.costume_id === id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return { costume: availability, upcomingBookings, movements };
  },

  createCostume(input: {
    name: string;
    sku?: string;
    category: CostumeCategory;
    size: CostumeSize;
    size_label?: string;
    size_category?: SizeCategory;
    description?: string | null;
    photo_url?: string | null;
    photo_path?: string | null;
    total_quantity: number;
    cleaning_quantity?: number;
    damaged_quantity?: number;
    lost_quantity?: number;
    low_stock_threshold?: number;
    rent_amount: number;
    purchase_amount?: number;
    deposit_amount: number;
    is_featured?: boolean;
    created_by: string;
  }): Costume {
    const db = readDb();
    const now = new Date().toISOString();
    const catPrefix = input.category.slice(0, 4).toUpperCase();
    const sku =
      input.sku?.trim().toUpperCase() ||
      `OSFD-${catPrefix}-${String(db.costumes.length + 1).padStart(3, "0")}`;

    if (db.costumes.some((c) => c.sku.toLowerCase() === sku.toLowerCase())) {
      throw new Error(`SKU ${sku} already exists.`);
    }

    const cleaning = input.cleaning_quantity ?? 0;
    const damaged = input.damaged_quantity ?? 0;
    const lost = input.lost_quantity ?? 0;
    if (cleaning + damaged + lost > input.total_quantity) {
      throw new Error("Cleaning + damaged + lost cannot exceed total quantity.");
    }

    const sizeLabel = (input.size_label || formatSizeDisplay(input.size)).trim();
    const sizeCategory = input.size_category ?? autoCategorizeSize(sizeLabel);
    const legacySize = input.size ?? mapSizeToLegacyEnum(sizeLabel, sizeCategory);

    const costume: Costume = {
      id: crypto.randomUUID(),
      sku,
      name: input.name.trim(),
      category: input.category,
      size: legacySize,
      size_label: sizeLabel,
      size_category: sizeCategory,
      description: input.description?.trim() || null,
      photo_url: input.photo_url || null,
      photo_path: input.photo_path || null,
      total_quantity: input.total_quantity,
      cleaning_quantity: cleaning,
      damaged_quantity: damaged,
      lost_quantity: lost,
      low_stock_threshold: input.low_stock_threshold ?? 2,
      rent_amount: input.rent_amount,
      purchase_amount: input.purchase_amount ?? 0,
      deposit_amount: input.deposit_amount,
      is_featured: Boolean(input.is_featured),
      is_active: true,
      created_by: input.created_by,
      created_at: now,
      updated_at: now,
    };
    db.costumes.push(costume);
    db.stock_movements.push({
      id: crypto.randomUUID(),
      costume_id: costume.id,
      order_id: null,
      movement_type: "initial",
      quantity_delta: costume.total_quantity,
      note: "Initial stock added",
      created_by: input.created_by,
      created_at: now,
    });
    writeDb(db);
    return costume;
  },

  updateCostume(
    id: string,
    updates: Partial<
      Pick<
        Costume,
        | "name"
        | "category"
        | "size"
        | "size_label"
        | "size_category"
        | "description"
        | "photo_url"
        | "photo_path"
        | "total_quantity"
        | "cleaning_quantity"
        | "damaged_quantity"
        | "lost_quantity"
        | "low_stock_threshold"
        | "rent_amount"
        | "purchase_amount"
        | "deposit_amount"
        | "is_featured"
        | "is_active"
      >
    >
  ): Costume {
    const db = readDb();
    const idx = db.costumes.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("Costume not found.");
    const current = db.costumes[idx];

    const merged: Costume = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    if (
      merged.cleaning_quantity + merged.damaged_quantity + merged.lost_quantity >
      merged.total_quantity
    ) {
      throw new Error(
        "Cleaning + damaged + lost units cannot exceed total quantity."
      );
    }

    db.costumes[idx] = merged;
    writeDb(db);
    return merged;
  },

  adjustCostumeStock(input: {
    costume_id: string;
    movement_type: StockMovementType;
    quantity: number;
    note?: string;
    user_id: string;
  }): Costume {
    const db = readDb();
    const idx = db.costumes.findIndex((c) => c.id === input.costume_id);
    if (idx === -1) throw new Error("Costume not found.");
    const c = { ...db.costumes[idx] };
    const qty = Math.max(1, Math.floor(input.quantity));

    switch (input.movement_type) {
      case "restock":
        c.total_quantity += qty;
        break;
      case "sent_to_cleaning":
        if (c.cleaning_quantity + c.damaged_quantity + c.lost_quantity + qty > c.total_quantity) {
          throw new Error("Not enough free shelf units to send to cleaning.");
        }
        c.cleaning_quantity += qty;
        break;
      case "cleaned":
        c.cleaning_quantity = Math.max(0, c.cleaning_quantity - qty);
        break;
      case "marked_damaged":
        if (c.cleaning_quantity + c.damaged_quantity + c.lost_quantity + qty > c.total_quantity) {
          throw new Error("Damaged units would exceed total stock.");
        }
        c.damaged_quantity += qty;
        break;
      case "repaired":
        c.damaged_quantity = Math.max(0, c.damaged_quantity - qty);
        break;
      case "marked_lost":
        if (c.cleaning_quantity + c.damaged_quantity + c.lost_quantity + qty > c.total_quantity) {
          throw new Error("Lost units would exceed total stock.");
        }
        c.lost_quantity += qty;
        break;
      case "found":
        c.lost_quantity = Math.max(0, c.lost_quantity - qty);
        break;
      default:
        break;
    }

    c.updated_at = new Date().toISOString();
    db.costumes[idx] = c;
    db.stock_movements.push({
      id: crypto.randomUUID(),
      costume_id: c.id,
      order_id: null,
      movement_type: input.movement_type,
      quantity_delta: qty,
      note: input.note?.trim() || null,
      created_by: input.user_id,
      created_at: c.updated_at,
    });
    writeDb(db);
    return c;
  },

  deleteCostume(id: string): { mode: "deleted" | "archived" } {
    const db = readDb();
    const used = db.order_items.some((i) => i.costume_id === id);
    if (!used) {
      db.costumes = db.costumes.filter((c) => c.id !== id);
      writeDb(db);
      return { mode: "deleted" };
    }
    const c = db.costumes.find((x) => x.id === id);
    if (c) {
      c.is_active = false;
      c.is_featured = false;
      c.updated_at = new Date().toISOString();
    }
    writeDb(db);
    return { mode: "archived" };
  },

  // ---------------- ORDERS & CONCURRENCY-SAFE BOOKING ----------------
  listOrders(): OrderListItem[] {
    const db = readDb();
    return db.orders
      .map((o) => {
        const items = db.order_items.filter((i) => i.order_id === o.id);
        const link = db.tracking_links.find((l) => l.order_id === o.id && l.is_active);
        return {
          ...o,
          item_count: items.length,
          total_units: items.reduce((sum, i) => sum + i.quantity, 0),
          financials: computeOrderFinancials(o),
          tracking_total_views: link?.total_views ?? 0,
          tracking_first_opened_at: link?.first_opened_at ?? null,
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  getOrderDetail(orderId: string): OrderDetail | null {
    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return null;

    const groups = (db.order_groups ?? [])
      .filter((g) => g.order_id === orderId && g.status !== "cancelled")
      .sort((a, b) => a.sort_order - b.sort_order);
    const items = db.order_items.filter(
      (i) => i.order_id === orderId && i.item_status !== "cancelled"
    );
    const history = db.order_status_history
      .filter((h) => h.order_id === orderId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((h) => ({
        ...h,
        changed_by_name:
          db.users.find((u) => u.id === h.changed_by)?.full_name ?? "System",
      }));
    const payments = db.order_payments
      .filter((p) => p.order_id === orderId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const tracking_link =
      db.tracking_links
        .filter((l) => l.order_id === orderId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .find((l) => l.is_active) ??
      db.tracking_links
        .filter((l) => l.order_id === orderId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ??
      null;
    const tracking_visits = db.tracking_visits
      .filter((v) => v.order_id === orderId)
      .sort((a, b) => b.visited_at.localeCompare(a.visited_at));

    return {
      ...order,
      groups,
      items,
      history,
      payments,
      tracking_link,
      tracking_visits,
      financials: computeOrderFinancials(order),
    };
  },

  async createOrderAtomic(input: {
    customer_type: CustomerType;
    customer_name: string;
    organization_name?: string | null;
    customer_phone: string;
    customer_address?: string | null;
    student_names?: string | null;
    internal_notes?: string | null;
    event_name?: string | null;
    event_date: string;
    pickup_date: string;
    return_date: string;
    fulfillment_method: FulfillmentMethod;
    initial_status?: "booked" | "delivered";
    discount_amount?: number;
    delivery_charge?: number;
    deposit_override?: number | null;
    advance_paid?: number;
    deposit_paid?: number;
    payment_method?: PaymentMethod;
    groups?: Array<{
      temp_key: string;
      group_name: string;
      teacher_name?: string | null;
      notes?: string | null;
    }>;
    items: Array<{
      costume_id: string;
      quantity: number;
      rate_type?: OrderRateType;
      unit_rate?: number | null;
      group_key?: string | null;
    }>;
    user_id: string;
  }): Promise<{
    order_id: string;
    order_number: string;
    tracking_token: string;
    status?: OrderStatus;
  }> {
    return withBookingLock(async () => {
      if (input.return_date < input.pickup_date) {
        throw new Error("Return date must be on or after pickup date.");
      }
      if (!input.items.length) {
        throw new Error("At least one costume item is required.");
      }

      const db = readDb();
      if (!db.order_groups) db.order_groups = [];
      const avail = this.listCostumesWithAvailability(
        input.pickup_date,
        input.return_date
      );
      const availMap = new Map(avail.map((c) => [c.id, c]));

      const aggregated = new Map<string, number>();
      for (const line of input.items) {
        if (line.quantity <= 0) {
          throw new Error("Quantity must be greater than zero.");
        }
        aggregated.set(
          line.costume_id,
          (aggregated.get(line.costume_id) ?? 0) + Math.floor(line.quantity)
        );
      }

      for (const [costumeId, reqQty] of aggregated.entries()) {
        const c = availMap.get(costumeId);
        if (!c) throw new Error(`Costume ${costumeId} not found or inactive.`);
        if (c.available_quantity < reqQty) {
          throw new Error(
            `INSUFFICIENT_STOCK: ${c.name} (${c.size_label || c.size}) has only ${c.available_quantity} available for ${input.pickup_date} to ${input.return_date} (requested ${reqQty}).`
          );
        }
      }

      let subtotalRent = 0;
      let depositRequired = 0;
      for (const line of input.items) {
        const c = availMap.get(line.costume_id)!;
        const rateType: OrderRateType =
          line.rate_type === "purchase" ? "purchase" : "rental";
        const unitRate =
          typeof line.unit_rate === "number" && line.unit_rate >= 0
            ? line.unit_rate
            : rateType === "purchase"
              ? c.purchase_amount || c.rent_amount
              : c.rent_amount;
        const unitDep =
          input.customer_type === "school" || rateType === "purchase"
            ? 0
            : c.deposit_amount;
        subtotalRent += unitRate * line.quantity;
        depositRequired += unitDep * line.quantity;
      }

      if (input.customer_type === "school") {
        depositRequired = 0;
      } else if (
        typeof input.deposit_override === "number" &&
        input.deposit_override >= 0
      ) {
        depositRequired = input.deposit_override;
      }

      const initStatus: OrderStatus =
        input.initial_status === "delivered" ? "delivered" : "booked";
      const isDelivered = initStatus === "delivered";
      const discount = Math.max(0, input.discount_amount ?? 0);
      const totalRent = Math.max(0, subtotalRent - discount);
      const advancePaid = Math.max(0, input.advance_paid ?? 0);
      const depositPaid = Math.max(0, input.deposit_paid ?? 0);

      db.orderSeq += 1;
      const year = new Date().getFullYear();
      const orderNumber = `OSFD-${year}-${String(db.orderSeq).padStart(4, "0")}`;
      const now = new Date().toISOString();
      const orderId = crypto.randomUUID();

      const order: Order = {
        id: orderId,
        order_number: orderNumber,
        customer_type: input.customer_type,
        customer_name: input.customer_name.trim(),
        organization_name: input.organization_name?.trim() || null,
        customer_phone: input.customer_phone.trim(),
        customer_address: input.customer_address?.trim() || null,
        student_names: input.student_names?.trim() || null,
        internal_notes: input.internal_notes?.trim() || null,
        event_name: input.event_name?.trim() || null,
        event_date: input.event_date,
        pickup_date: input.pickup_date,
        return_date: input.return_date,
        fulfillment_method: input.fulfillment_method,
        status: initStatus,
        subtotal_rent: subtotalRent,
        discount_amount: discount,
        total_rent: totalRent,
        delivery_charge: Math.max(0, Number(input.delivery_charge ?? 0)),
        deposit_required: depositRequired,
        advance_paid: advancePaid,
        deposit_paid: depositPaid,
        additional_rent_paid: 0,
        late_fee: 0,
        damage_charge: 0,
        deposit_refunded: 0,
        packed_at: isDelivered ? now : null,
        delivered_at: isDelivered ? now : null,
        returned_at: null,
        cleaned_at: null,
        closed_at: null,
        cancelled_at: null,
        cancel_reason: null,
        created_by: input.user_id,
        updated_by: input.user_id,
        created_at: now,
        updated_at: now,
      };
      db.orders.push(order);

      const groupMap = new Map<string, string>();
      (input.groups ?? []).forEach((g, idx) => {
        if (!g.group_name.trim()) return;
        const gid = crypto.randomUUID();
        db.order_groups.push({
          id: gid,
          order_id: orderId,
          group_name: g.group_name.trim(),
          teacher_name: g.teacher_name?.trim() || null,
          notes: g.notes?.trim() || null,
          status: initStatus,
          sort_order: idx + 1,
          created_at: now,
          updated_at: now,
        });
        groupMap.set(g.temp_key, gid);
      });

      for (const line of input.items) {
        const c = availMap.get(line.costume_id)!;
        const rateType: OrderRateType =
          line.rate_type === "purchase" ? "purchase" : "rental";
        const unitRate =
          typeof line.unit_rate === "number" && line.unit_rate >= 0
            ? line.unit_rate
            : rateType === "purchase"
              ? c.purchase_amount || c.rent_amount
              : c.rent_amount;
        const unitDep =
          input.customer_type === "school" || rateType === "purchase"
            ? 0
            : c.deposit_amount;
        db.order_items.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          group_id: (line.group_key && groupMap.get(line.group_key)) || null,
          costume_id: c.id,
          costume_name_snapshot: c.name,
          category_snapshot: c.category,
          size_snapshot: c.size,
          size_label: c.size_label || formatSizeDisplay(c.size),
          quantity: line.quantity,
          rate_type: rateType,
          unit_rent: unitRate,
          unit_deposit: unitDep,
          line_rent_total: unitRate * line.quantity,
          line_deposit_total: unitDep * line.quantity,
          is_packed: isDelivered,
          packed_at: isDelivered ? now : null,
          item_status: initStatus,
          returned_quantity: 0,
          damaged_quantity: 0,
          lost_quantity: 0,
          created_at: now,
        });
      }

      if (isDelivered) {
        db.order_status_history.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          from_status: null,
          to_status: "booked",
          note: "Order created at counter",
          changed_by: input.user_id,
          created_at: now,
        });
        db.order_status_history.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          from_status: "booked",
          to_status: "delivered",
          note: "Delivered immediately upon booking",
          changed_by: input.user_id,
          created_at: now,
        });
      } else {
        db.order_status_history.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          from_status: null,
          to_status: "booked",
          note: "Order booked",
          changed_by: input.user_id,
          created_at: now,
        });
      }

      if (advancePaid > 0) {
        db.order_payments.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          payment_type: "advance",
          amount: advancePaid,
          method: input.payment_method ?? "cash",
          reference_note: "Booking amount",
          recorded_by: input.user_id,
          created_at: now,
        });
      }
      if (depositPaid > 0) {
        db.order_payments.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          payment_type: "deposit",
          amount: depositPaid,
          method: input.payment_method ?? "cash",
          reference_note: "Security deposit at booking",
          recorded_by: input.user_id,
          created_at: now,
        });
      }

      const token = generateTrackingToken();
      db.tracking_links.push({
        id: crypto.randomUUID(),
        order_id: orderId,
        token,
        token_hash: hashToken(token),
        is_active: true,
        expires_at: null,
        revoked_at: null,
        revoked_by: null,
        first_opened_at: null,
        last_opened_at: null,
        total_views: 0,
        created_by: input.user_id,
        created_at: now,
      });

      writeDb(db);
      return {
        order_id: orderId,
        order_number: orderNumber,
        tracking_token: token,
        status: initStatus,
      };
    });
  },

  async updateOrderAtomic(input: {
    order_id: string;
    customer_name: string;
    organization_name?: string | null;
    customer_phone: string;
    customer_address?: string | null;
    student_names?: string | null;
    internal_notes?: string | null;
    event_name?: string | null;
    event_date: string;
    pickup_date: string;
    return_date: string;
    fulfillment_method: FulfillmentMethod;
    discount_amount?: number;
    delivery_charge?: number;
    deposit_override?: number | null;
    groups?: Array<{
      id?: string | null;
      temp_key: string;
      group_name: string;
      teacher_name?: string | null;
      notes?: string | null;
    }>;
    items: Array<{
      id?: string | null;
      costume_id: string;
      quantity: number;
      rate_type?: OrderRateType;
      unit_rate?: number | null;
      group_key?: string | null;
    }>;
    user_id: string;
  }): Promise<OrderDetail> {
    return withBookingLock(async () => {
      const db = readDb();
      if (!db.order_groups) db.order_groups = [];
      const idx = db.orders.findIndex((o) => o.id === input.order_id);
      if (idx === -1) throw new Error("Order not found.");
      const order = { ...db.orders[idx] };
      if (["returned", "cleaned", "closed", "cancelled"].includes(order.status)) {
        throw new Error(`Cannot edit an order after it has been ${order.status}.`);
      }

      const avail = this.listCostumesWithAvailability(
        input.pickup_date,
        input.return_date,
        input.order_id
      );
      const availMap = new Map(avail.map((c) => [c.id, c]));
      const aggregated = new Map<string, number>();
      for (const line of input.items) {
        aggregated.set(
          line.costume_id,
          (aggregated.get(line.costume_id) ?? 0) + line.quantity
        );
      }
      for (const [cid, reqQty] of aggregated.entries()) {
        const c = availMap.get(cid);
        if (!c || c.available_quantity < reqQty) {
          throw new Error(`INSUFFICIENT_STOCK: Insufficient stock for selected dates.`);
        }
      }

      const now = new Date().toISOString();
      const groupMap = new Map<string, string>();
      const keptGroupIds = new Set<string>();
      (input.groups ?? []).forEach((g, i) => {
        if (!g.group_name.trim()) return;
        const existing = g.id
          ? db.order_groups.find((x) => x.id === g.id && x.order_id === order.id)
          : undefined;
        if (existing) {
          existing.group_name = g.group_name.trim();
          existing.teacher_name = g.teacher_name?.trim() || null;
          existing.notes = g.notes?.trim() || null;
          existing.sort_order = i + 1;
          existing.updated_at = now;
          keptGroupIds.add(existing.id);
          groupMap.set(g.temp_key, existing.id);
          groupMap.set(existing.id, existing.id);
        } else {
          const gid = crypto.randomUUID();
          db.order_groups.push({
            id: gid,
            order_id: order.id,
            group_name: g.group_name.trim(),
            teacher_name: g.teacher_name?.trim() || null,
            notes: g.notes?.trim() || null,
            status: order.status,
            sort_order: i + 1,
            created_at: now,
            updated_at: now,
          });
          keptGroupIds.add(gid);
          groupMap.set(g.temp_key, gid);
        }
      });

      let subtotalRent = 0;
      let depositRequired = 0;
      const keptItemIds = new Set<string>();
      for (const line of input.items) {
        const c = availMap.get(line.costume_id)!;
        const rateType: OrderRateType =
          line.rate_type === "purchase" ? "purchase" : "rental";
        const unitRate =
          typeof line.unit_rate === "number" && line.unit_rate >= 0
            ? line.unit_rate
            : rateType === "purchase"
              ? c.purchase_amount || c.rent_amount
              : c.rent_amount;
        const unitDep =
          order.customer_type === "school" || rateType === "purchase"
            ? 0
            : c.deposit_amount;
        subtotalRent += unitRate * line.quantity;
        depositRequired += unitDep * line.quantity;
        const gid = (line.group_key && groupMap.get(line.group_key)) || null;
        const existing = line.id
          ? db.order_items.find((x) => x.id === line.id && x.order_id === order.id)
          : undefined;
        if (existing) {
          existing.group_id = gid;
          existing.costume_id = c.id;
          existing.costume_name_snapshot = c.name;
          existing.category_snapshot = c.category;
          existing.size_snapshot = c.size;
          existing.size_label = c.size_label || formatSizeDisplay(c.size);
          existing.quantity = line.quantity;
          existing.rate_type = rateType;
          existing.unit_rent = unitRate;
          existing.unit_deposit = unitDep;
          existing.line_rent_total = unitRate * line.quantity;
          existing.line_deposit_total = unitDep * line.quantity;
          keptItemIds.add(existing.id);
        } else {
          const itemId = crypto.randomUUID();
          db.order_items.push({
            id: itemId,
            order_id: order.id,
            group_id: gid,
            costume_id: c.id,
            costume_name_snapshot: c.name,
            category_snapshot: c.category,
            size_snapshot: c.size,
            size_label: c.size_label || formatSizeDisplay(c.size),
            quantity: line.quantity,
            rate_type: rateType,
            unit_rent: unitRate,
            unit_deposit: unitDep,
            line_rent_total: unitRate * line.quantity,
            line_deposit_total: unitDep * line.quantity,
            is_packed: order.status === "delivered",
            packed_at: order.status === "delivered" ? now : null,
            item_status: order.status === "delivered" ? "delivered" : "booked",
            returned_quantity: 0,
            damaged_quantity: 0,
            lost_quantity: 0,
            created_at: now,
          });
          keptItemIds.add(itemId);
        }
      }

      db.order_items = db.order_items.filter(
        (x) => x.order_id !== order.id || keptItemIds.has(x.id)
      );
      db.order_groups = db.order_groups.filter(
        (x) => x.order_id !== order.id || keptGroupIds.has(x.id)
      );

      if (order.customer_type === "school") {
        depositRequired = 0;
      } else if (
        typeof input.deposit_override === "number" &&
        input.deposit_override >= 0
      ) {
        depositRequired = input.deposit_override;
      }

      order.customer_name = input.customer_name.trim();
      order.organization_name =
        order.customer_type === "school"
          ? input.organization_name?.trim() || null
          : null;
      order.customer_phone = input.customer_phone.trim();
      order.customer_address = input.customer_address?.trim() || null;
      order.student_names = input.student_names?.trim() || null;
      order.internal_notes = input.internal_notes?.trim() || null;
      order.event_name = input.event_name?.trim() || null;
      order.event_date = input.event_date;
      order.pickup_date = input.pickup_date;
      order.return_date = input.return_date;
      order.fulfillment_method = input.fulfillment_method;
      order.subtotal_rent = subtotalRent;
      order.discount_amount = Math.max(0, input.discount_amount ?? 0);
      order.total_rent = Math.max(0, subtotalRent - order.discount_amount);
      if (input.delivery_charge !== undefined) {
        order.delivery_charge = Math.max(0, Number(input.delivery_charge) || 0);
      }
      order.deposit_required = depositRequired;
      order.updated_by = input.user_id;
      order.updated_at = now;
      db.orders[idx] = order;

      writeDb(db);
      return this.getOrderDetail(order.id)!;
    });
  },

  toggleOrderItemStatus(input: {
    order_id: string;
    item_id: string;
    is_packed?: boolean;
    item_status?: OrderStatus;
    group_id?: string | null;
    update_group?: boolean;
  }): OrderDetail {
    const db = readDb();
    const item = db.order_items.find(
      (i) => i.id === input.item_id && i.order_id === input.order_id
    );
    if (!item) throw new Error("Item not found.");
    if (input.is_packed !== undefined) {
      item.is_packed = input.is_packed;
      item.packed_at = input.is_packed ? new Date().toISOString() : null;
      if (!input.item_status) {
        if (input.is_packed && item.item_status === "booked") item.item_status = "packed";
        if (!input.is_packed && item.item_status === "packed") item.item_status = "booked";
      }
    }
    if (input.item_status) {
      item.item_status = input.item_status;
      item.is_packed = ["packed", "delivered", "returned", "cleaned", "closed"].includes(
        input.item_status
      );
    }
    if (input.update_group) {
      item.group_id = input.group_id ?? null;
    }
    writeDb(db);
    return this.getOrderDetail(input.order_id)!;
  },

  createOrderGroup(input: {
    order_id: string;
    group_name: string;
    teacher_name?: string | null;
    notes?: string | null;
  }): OrderDetail {
    const db = readDb();
    if (!db.order_groups) db.order_groups = [];
    const now = new Date().toISOString();
    db.order_groups.push({
      id: crypto.randomUUID(),
      order_id: input.order_id,
      group_name: input.group_name.trim(),
      teacher_name: input.teacher_name?.trim() || null,
      notes: input.notes?.trim() || null,
      status: "booked",
      sort_order: db.order_groups.filter((g) => g.order_id === input.order_id).length + 1,
      created_at: now,
      updated_at: now,
    });
    writeDb(db);
    return this.getOrderDetail(input.order_id)!;
  },

  updateOrderGroup(input: {
    order_id: string;
    group_id: string;
    status?: OrderStatus;
    group_name?: string;
    teacher_name?: string | null;
    notes?: string | null;
  }): OrderDetail {
    const db = readDb();
    if (!db.order_groups) db.order_groups = [];
    const grp = db.order_groups.find(
      (g) => g.id === input.group_id && g.order_id === input.order_id
    );
    if (!grp) throw new Error("Group not found.");
    const now = new Date().toISOString();
    if (input.group_name !== undefined) grp.group_name = input.group_name.trim();
    if (input.teacher_name !== undefined)
      grp.teacher_name = input.teacher_name?.trim() || null;
    if (input.notes !== undefined) grp.notes = input.notes?.trim() || null;
    if (input.status) {
      grp.status = input.status;
      const packed = ["packed", "delivered", "returned", "cleaned", "closed"].includes(
        input.status
      );
      for (const item of db.order_items) {
        if (item.order_id === input.order_id && item.group_id === input.group_id) {
          item.item_status = input.status;
          item.is_packed = packed;
          item.packed_at = packed ? item.packed_at || now : null;
        }
      }
    }
    grp.updated_at = now;
    writeDb(db);
    return this.getOrderDetail(input.order_id)!;
  },

  deleteOrderGroup(orderId: string, groupId: string): OrderDetail {
    const db = readDb();
    if (!db.order_groups) db.order_groups = [];
    for (const item of db.order_items) {
      if (item.order_id === orderId && item.group_id === groupId) {
        item.group_id = null;
      }
    }
    db.order_groups = db.order_groups.filter(
      (g) => !(g.order_id === orderId && g.id === groupId)
    );
    writeDb(db);
    return this.getOrderDetail(orderId)!;
  },

  updateOrderDeliveryCharge(
    orderId: string,
    deliveryCharge: number,
    userId: string
  ): OrderDetail {
    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error("Order not found.");
    order.delivery_charge = Math.max(0, Number(deliveryCharge) || 0);
    order.updated_by = userId;
    order.updated_at = new Date().toISOString();
    writeDb(db);
    return this.getOrderDetail(orderId)!;
  },

  deleteOrder(orderId: string, isOwner: boolean): void {
    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error("Order not found.");
    if (!isOwner && !["booked", "cancelled"].includes(order.status)) {
      throw new Error(
        "FORBIDDEN: Only the Owner can delete orders once packed, delivered, or settled."
      );
    }
    db.orders = db.orders.filter((o) => o.id !== orderId);
    db.order_groups = (db.order_groups ?? []).filter((g) => g.order_id !== orderId);
    db.order_items = db.order_items.filter((i) => i.order_id !== orderId);
    db.order_status_history = db.order_status_history.filter((h) => h.order_id !== orderId);
    db.order_payments = db.order_payments.filter((p) => p.order_id !== orderId);
    db.tracking_links = db.tracking_links.filter((l) => l.order_id !== orderId);
    db.tracking_visits = db.tracking_visits.filter((v) => v.order_id !== orderId);
    db.dashboard_notifications = db.dashboard_notifications.filter((n) => n.order_id !== orderId);
    writeDb(db);
  },

  transitionOrderStatus(input: {
    order_id: string;
    to_status: OrderStatus;
    note?: string;
    late_fee?: number;
    damage_charge?: number;
    deposit_refunded?: number;
    refund_method?: PaymentMethod;
    return_items?: Array<{
      order_item_id: string;
      returned_quantity: number;
      damaged_quantity: number;
      lost_quantity: number;
    }>;
    user_id: string;
    is_owner: boolean;
  }): OrderDetail {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === input.order_id);
    if (idx === -1) throw new Error("Order not found.");
    const order = { ...db.orders[idx] };

    const allowed = getNextAllowedStatuses(order.status, input.is_owner);
    if (!allowed.includes(input.to_status)) {
      throw new Error(
        `Cannot transition order from ${order.status} to ${input.to_status}.`
      );
    }

    const now = new Date().toISOString();

    if (input.to_status === "returned" && input.return_items?.length) {
      for (const ret of input.return_items) {
        const itemIdx = db.order_items.findIndex(
          (i) => i.id === ret.order_item_id && i.order_id === order.id
        );
        if (itemIdx === -1) continue;
        const item = db.order_items[itemIdx];
        const damagedQty = Math.min(item.quantity, Math.max(0, ret.damaged_quantity || 0));
        const lostQty = Math.min(
          item.quantity - damagedQty,
          Math.max(0, ret.lost_quantity || 0)
        );
        const returnedQty = Math.min(
          item.quantity,
          Math.max(0, ret.returned_quantity ?? item.quantity - lostQty)
        );

        db.order_items[itemIdx] = {
          ...item,
          returned_quantity: returnedQty,
          damaged_quantity: damagedQty,
          lost_quantity: lostQty,
        };

        const cIdx = db.costumes.findIndex((c) => c.id === item.costume_id);
        if (cIdx !== -1) {
          const c = { ...db.costumes[cIdx] };
          if (damagedQty > 0) {
            c.damaged_quantity = Math.min(
              c.total_quantity - c.lost_quantity - c.cleaning_quantity,
              c.damaged_quantity + damagedQty
            );
            db.stock_movements.push({
              id: crypto.randomUUID(),
              costume_id: c.id,
              order_id: order.id,
              movement_type: "marked_damaged",
              quantity_delta: damagedQty,
              note: input.note?.trim() || "Damaged on return",
              created_by: input.user_id,
              created_at: now,
            });
          }
          if (lostQty > 0) {
            c.lost_quantity = Math.min(
              c.total_quantity - c.damaged_quantity - c.cleaning_quantity,
              c.lost_quantity + lostQty
            );
            db.stock_movements.push({
              id: crypto.randomUUID(),
              costume_id: c.id,
              order_id: order.id,
              movement_type: "marked_lost",
              quantity_delta: lostQty,
              note: input.note?.trim() || "Lost on return",
              created_by: input.user_id,
              created_at: now,
            });
          }
          c.updated_at = now;
          db.costumes[cIdx] = c;
        }
      }
    }

    const fromStatus = order.status;
    order.status = input.to_status;
    if (input.to_status === "packed") order.packed_at = now;
    if (input.to_status === "delivered") order.delivered_at = now;
    if (input.to_status === "returned") order.returned_at = now;
    if (input.to_status === "cleaned") order.cleaned_at = now;
    if (input.to_status === "closed") order.closed_at = now;
    if (input.to_status === "cancelled") {
      order.cancelled_at = now;
      order.cancel_reason = input.note?.trim() || order.cancel_reason;
    }

    if (typeof input.late_fee === "number" && input.late_fee >= 0) {
      order.late_fee = input.late_fee;
    }
    if (typeof input.damage_charge === "number" && input.damage_charge >= 0) {
      order.damage_charge = input.damage_charge;
    }
    if (typeof input.deposit_refunded === "number" && input.deposit_refunded > 0) {
      order.deposit_refunded += input.deposit_refunded;
      db.order_payments.push({
        id: crypto.randomUUID(),
        order_id: order.id,
        payment_type: "deposit_refund",
        amount: input.deposit_refunded,
        method: input.refund_method ?? "cash",
        reference_note: input.note?.trim() || "Deposit refund",
        recorded_by: input.user_id,
        created_at: now,
      });
    }

    order.updated_by = input.user_id;
    order.updated_at = now;
    db.orders[idx] = order;

    db.order_status_history.push({
      id: crypto.randomUUID(),
      order_id: order.id,
      from_status: fromStatus,
      to_status: input.to_status,
      note: input.note?.trim() || null,
      changed_by: input.user_id,
      created_at: now,
    });

    // Expire tracking link 30 days after order closes
    if (input.to_status === "closed") {
      const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
      for (const link of db.tracking_links) {
        if (link.order_id === order.id && link.is_active) {
          link.expires_at = expiresAt;
        }
      }
    }

    writeDb(db);
    return this.getOrderDetail(order.id)!;
  },

  recordOrderPayment(input: {
    order_id: string;
    payment_type: PaymentType;
    amount: number;
    method: PaymentMethod;
    reference_note?: string;
    user_id: string;
  }): OrderDetail {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === input.order_id);
    if (idx === -1) throw new Error("Order not found.");
    if (input.amount <= 0) throw new Error("Amount must be greater than zero.");

    const order = { ...db.orders[idx] };
    const now = new Date().toISOString();

    db.order_payments.push({
      id: crypto.randomUUID(),
      order_id: order.id,
      payment_type: input.payment_type,
      amount: input.amount,
      method: input.method,
      reference_note: input.reference_note?.trim() || null,
      recorded_by: input.user_id,
      created_at: now,
    });

    if (input.payment_type === "advance") order.advance_paid += input.amount;
    if (input.payment_type === "deposit") order.deposit_paid += input.amount;
    if (input.payment_type === "balance") order.additional_rent_paid += input.amount;
    if (input.payment_type === "late_fee") order.late_fee += input.amount;
    if (input.payment_type === "damage_charge") order.damage_charge += input.amount;
    if (input.payment_type === "deposit_refund") order.deposit_refunded += input.amount;

    order.updated_by = input.user_id;
    order.updated_at = now;
    db.orders[idx] = order;
    writeDb(db);
    return this.getOrderDetail(order.id)!;
  },

  // ---------------- TRACKING & VISIT LOGGING ----------------
  revokeOrRegenerateTrackingLink(
    orderId: string,
    action: "revoke" | "regenerate",
    ownerId: string
  ): { action: string; token: string | null; expires_at: string | null } {
    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error("Order not found.");
    const now = new Date().toISOString();

    for (const link of db.tracking_links) {
      if (link.order_id === orderId && link.is_active) {
        link.is_active = false;
        link.revoked_at = now;
        link.revoked_by = ownerId;
      }
    }

    if (action === "revoke") {
      writeDb(db);
      return { action: "revoked", token: null, expires_at: null };
    }

    const expiresAt =
      order.status === "closed" && order.closed_at
        ? new Date(new Date(order.closed_at).getTime() + 30 * 86400000).toISOString()
        : null;
    const token = generateTrackingToken();
    db.tracking_links.push({
      id: crypto.randomUUID(),
      order_id: orderId,
      token,
      token_hash: hashToken(token),
      is_active: true,
      expires_at: expiresAt,
      revoked_at: null,
      revoked_by: null,
      first_opened_at: null,
      last_opened_at: null,
      total_views: 0,
      created_by: ownerId,
      created_at: now,
    });
    writeDb(db);
    return { action: "regenerated", token, expires_at: expiresAt };
  },

  getPublicTrackingByTokenHash(tokenHash: string): PublicTrackingPayload {
    const db = readDb();
    const shop = db.shop_settings;
    const link = db.tracking_links.find((l) => l.token_hash === tokenHash);

    if (!link) {
      return {
        state: "not_found",
        shop_name: shop.shop_name,
        shop_phone: shop.public_phone,
        shop_whatsapp: shop.whatsapp_number,
      };
    }
    if (!link.is_active || link.revoked_at) {
      return {
        state: "revoked",
        shop_name: shop.shop_name,
        shop_phone: shop.public_phone,
        shop_whatsapp: shop.whatsapp_number,
      };
    }
    if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
      return {
        state: "expired",
        shop_name: shop.shop_name,
        shop_phone: shop.public_phone,
        shop_whatsapp: shop.whatsapp_number,
      };
    }

    const order = db.orders.find((o) => o.id === link.order_id);
    if (!order) {
      return {
        state: "not_found",
        shop_name: shop.shop_name,
        shop_phone: shop.public_phone,
        shop_whatsapp: shop.whatsapp_number,
      };
    }

    const financials = computeOrderFinancials(order);
    const items = db.order_items
      .filter((i) => i.order_id === order.id)
      .map((i) => ({
        name: i.costume_name_snapshot,
        category: i.category_snapshot,
        size: i.size_snapshot,
        quantity: i.quantity,
      }));
    const timeline = db.order_status_history
      .filter((h) => h.order_id === order.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((h) => ({
        status: h.to_status,
        at: h.created_at,
      }));

    // Strictly ZERO PII: no customer_address, no customer_phone, no student_names, no internal_notes!
    return {
      state: "ok",
      order_number: order.order_number,
      customer_type: order.customer_type,
      status: order.status,
      event_name: order.event_name,
      event_date: order.event_date,
      pickup_date: order.pickup_date,
      return_date: order.return_date,
      fulfillment_method: order.fulfillment_method,
      items,
      timeline,
      total_rent: order.total_rent,
      deposit_required: order.deposit_required,
      balance_due: financials.balance_due,
      refundable_deposit: financials.refundable_deposit,
      expires_at: link.expires_at,
      shop_name: shop.shop_name,
      shop_phone: shop.public_phone,
      shop_whatsapp: shop.whatsapp_number,
    };
  },

  logTrackingVisit(input: {
    token_hash: string;
    device_type: DeviceKind;
    browser_family: string;
    ip_hash: string;
  }): { counted: boolean; is_first_open?: boolean; total_views?: number; reason?: string } {
    const db = readDb();
    const linkIdx = db.tracking_links.findIndex(
      (l) => l.token_hash === input.token_hash
    );
    if (linkIdx === -1) return { counted: false, reason: "not_found" };
    const link = db.tracking_links[linkIdx];

    if (!link.is_active || link.revoked_at) {
      return { counted: false, reason: "revoked" };
    }
    if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
      return { counted: false, reason: "expired" };
    }

    const now = new Date().toISOString();
    const isFirst = !link.first_opened_at;

    link.first_opened_at = link.first_opened_at ?? now;
    link.last_opened_at = now;
    link.total_views += 1;

    db.tracking_visits.push({
      id: crypto.randomUUID(),
      tracking_link_id: link.id,
      order_id: link.order_id,
      visited_at: now,
      device_type: input.device_type,
      browser_family: input.browser_family,
      is_first_open: isFirst,
    });

    let notification: DashboardNotification | null = null;
    if (isFirst) {
      const order = db.orders.find((o) => o.id === link.order_id);
      if (order) {
        notification = {
          id: crypto.randomUUID(),
          type: "tracking_first_open",
          order_id: order.id,
          title: `Tracking link opened: ${order.order_number}`,
          body: `${order.organization_name || order.customer_name} opened their order tracking page (${input.device_type}).`,
          metadata: {
            order_number: order.order_number,
            device_type: input.device_type,
            opened_at: now,
          },
          is_read: false,
          created_at: now,
        };
        db.dashboard_notifications.unshift(notification);
      }
    }

    writeDb(db);

    if (notification) {
      localNotificationBus.emit("notification", notification);
    }

    return {
      counted: true,
      is_first_open: isFirst,
      total_views: link.total_views,
    };
  },

  checkRateLimit(
    bucketKey: string,
    limit: number,
    windowSeconds: number
  ): { allowed: boolean; remaining: number; retry_after: number } {
    const now = Date.now();
    const existing = rateBuckets.get(bucketKey);
    if (!existing || now - existing.windowStart >= windowSeconds * 1000) {
      rateBuckets.set(bucketKey, { count: 1, windowStart: now });
      return { allowed: true, remaining: Math.max(0, limit - 1), retry_after: 0 };
    }
    existing.count += 1;
    if (existing.count > limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((windowSeconds * 1000 - (now - existing.windowStart)) / 1000)
      );
      return { allowed: false, remaining: 0, retry_after: retryAfter };
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      retry_after: 0,
    };
  },

  // ---------------- NOTIFICATIONS & PUBLIC SHOWCASE ----------------
  listNotifications(limit = 20): DashboardNotification[] {
    return readDb()
      .dashboard_notifications.sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },

  markNotificationsRead(id?: string): void {
    const db = readDb();
    for (const n of db.dashboard_notifications) {
      if (!id || n.id === id) n.is_read = true;
    }
    writeDb(db);
  },

  getPublicShowcaseCostumes(): ShowcaseCostume[] {
    return readDb()
      .costumes.filter((c) => c.is_active && c.is_featured)
      .slice(0, 8)
      .map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        size: c.size,
        rent_amount: c.rent_amount,
        photo_url: c.photo_url,
        description: c.description,
      }));
  },

  // ---------------- OWNER REPORT ----------------
  getOwnerReport(startDate: string, endDate: string): OwnerReportSummary {
    const db = readDb();
    const inPeriod = db.orders.filter(
      (o) => o.pickup_date >= startDate && o.pickup_date <= endDate
    );

    let grossRent = 0;
    let totalCollected = 0;
    let depositsHeld = 0;
    let pendingBalances = 0;
    let lateFees = 0;
    let damageCharges = 0;
    let depositRefunded = 0;

    const costumeStats = new Map<
      string,
      {
        costume_id: string;
        name: string;
        category: CostumeCategory;
        size: CostumeSize;
        units_booked: number;
        rent_generated: number;
      }
    >();
    const catStats = new Map<
      CostumeCategory,
      { category: CostumeCategory; units_booked: number; rent_generated: number }
    >();

    for (const o of inPeriod) {
      const fin = computeOrderFinancials(o);
      totalCollected += fin.total_collected;
      pendingBalances += fin.balance_due;
      lateFees += o.late_fee;
      damageCharges += o.damage_charge;
      depositRefunded += o.deposit_refunded;

      if (o.status !== "cancelled") {
        grossRent += o.total_rent;
        if (["booked", "packed", "delivered", "returned", "cleaned"].includes(o.status)) {
          depositsHeld += Math.max(0, o.deposit_paid - o.deposit_refunded);
        }

        const items = db.order_items.filter((i) => i.order_id === o.id);
        for (const it of items) {
          const prev = costumeStats.get(it.costume_id) ?? {
            costume_id: it.costume_id,
            name: it.costume_name_snapshot,
            category: it.category_snapshot,
            size: it.size_snapshot,
            units_booked: 0,
            rent_generated: 0,
          };
          prev.units_booked += it.quantity;
          prev.rent_generated += it.line_rent_total;
          costumeStats.set(it.costume_id, prev);

          const cPrev = catStats.get(it.category_snapshot) ?? {
            category: it.category_snapshot,
            units_booked: 0,
            rent_generated: 0,
          };
          cPrev.units_booked += it.quantity;
          cPrev.rent_generated += it.line_rent_total;
          catStats.set(it.category_snapshot, cPrev);
        }
      }
    }

    return {
      period_start: startDate,
      period_end: endDate,
      total_orders: inPeriod.length,
      school_orders: inPeriod.filter((o) => o.customer_type === "school").length,
      individual_orders: inPeriod.filter((o) => o.customer_type === "individual").length,
      cancelled_orders: inPeriod.filter((o) => o.status === "cancelled").length,
      gross_rent_booked: grossRent,
      total_collected: totalCollected,
      deposits_currently_held: depositsHeld,
      pending_balances: pendingBalances,
      total_late_fees: lateFees,
      total_damage_charges: damageCharges,
      total_deposit_refunded: depositRefunded,
      top_costumes: Array.from(costumeStats.values())
        .sort((a, b) => b.units_booked - a.units_booked)
        .slice(0, 8),
      category_breakdown: Array.from(catStats.values()).sort(
        (a, b) => b.rent_generated - a.rent_generated
      ),
    };
  },
};
