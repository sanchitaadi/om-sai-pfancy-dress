import { computeOrderFinancials, todayISO } from "./constants";
import { localDb } from "./local-store";
import { hashToken } from "./security";
import { autoCategorizeSize, mapSizeToLegacyEnum } from "./sizing";
import { createSupabaseAdminClient } from "./supabase/admin";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";
import type {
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
  PublicTrackingPayload,
  ShopSettings,
  ShowcaseCostume,
  SizeCategory,
  StockMovement,
  StockMovementType,
  TrackingLink,
  TrackingVisit,
} from "./types";

export const repo = {
  // ---------------- SHOP SETTINGS ----------------
  async getShopSettings(): Promise<ShopSettings> {
    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data, error } = await client!
        .from("shop_settings")
        .select("*")
        .eq("id", 1)
        .single();
      if (error || !data) {
        return localDb.getShopSettings();
      }
      return data as ShopSettings;
    }
    return localDb.getShopSettings();
  },

  async updateShopSettings(
    updates: Partial<ShopSettings>,
    userId: string
  ): Promise<ShopSettings> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!
        .from("shop_settings")
        .update({
          shop_name: updates.shop_name,
          tagline: updates.tagline,
          public_phone: updates.public_phone,
          whatsapp_number: updates.whatsapp_number,
          invoice_address: updates.invoice_address,
          invoice_footer_terms: updates.invoice_footer_terms,
          default_daily_late_fee: updates.default_daily_late_fee,
          updated_by: userId,
        })
        .eq("id", 1)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return data as ShopSettings;
    }
    return localDb.updateShopSettings(updates);
  },

  // ---------------- STOCK & AVAILABILITY ----------------
  async listCostumesWithAvailability(
    startDate: string = todayISO(),
    endDate: string = todayISO(),
    excludeOrderId?: string
  ): Promise<CostumeWithAvailability[]> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const [{ data: avail, error: aErr }, { data: fullRows, error: cErr }] =
        await Promise.all([
          supabase!.rpc("get_costume_availability", {
            p_start: startDate,
            p_end: endDate,
            p_exclude_order_id: excludeOrderId ?? null,
          }),
          supabase!.from("costumes").select("*").eq("is_active", true),
        ]);
      if (aErr) throw new Error(aErr.message);
      if (cErr) throw new Error(cErr.message);

      const fullMap = new Map(
        ((fullRows ?? []) as Costume[]).map((c) => [c.id, c])
      );

      return ((avail ?? []) as Array<{
        costume_id: string;
        available_quantity: number;
        reserved_quantity: number;
        rented_quantity: number;
        cleaning_quantity: number;
        is_low_stock: boolean;
      }>)
        .map((row) => {
          const base = fullMap.get(row.costume_id);
          if (!base) return null;
          return {
            ...base,
            purchase_amount: Number(base.purchase_amount ?? 0),
            size_category:
              base.size_category ??
              autoCategorizeSize(base.size_label || base.size),
            available_quantity: row.available_quantity,
            reserved_quantity: row.reserved_quantity,
            rented_quantity: row.rented_quantity,
            active_cleaning_quantity: row.cleaning_quantity,
            is_low_stock: row.is_low_stock,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }

    return localDb.listCostumesWithAvailability(startDate, endDate, excludeOrderId);
  },

  async getCostumeDetail(id: string) {
    if (isSupabaseConfigured()) {
      const today = todayISO();
      const list = await this.listCostumesWithAvailability(today, today);
      const costume = list.find((c) => c.id === id);
      if (!costume) return null;

      const supabase = await createSupabaseServerClient();
      const [{ data: orderItems }, { data: movements }] = await Promise.all([
        supabase!
          .from("order_items")
          .select(
            "quantity, order:orders(id, order_number, customer_name, organization_name, status, pickup_date, return_date)"
          )
          .eq("costume_id", id),
        supabase!
          .from("stock_movements")
          .select("*")
          .eq("costume_id", id)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      const upcomingBookings = (orderItems ?? [])
        .map((row: Record<string, unknown>) => {
          const o = row.order as Record<string, unknown> | null;
          if (!o || o.status === "cancelled" || o.status === "closed") return null;
          return {
            order_id: String(o.id),
            order_number: String(o.order_number),
            customer_label: String(o.organization_name || o.customer_name),
            status: o.status as OrderStatus,
            pickup_date: String(o.pickup_date),
            return_date: String(o.return_date),
            quantity: Number(row.quantity),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));

      return {
        costume,
        upcomingBookings,
        movements: (movements ?? []) as StockMovement[],
      };
    }

    return localDb.getCostumeDetail(id);
  },

  async createCostume(input: {
    name: string;
    sku?: string;
    category: CostumeCategory;
    size?: CostumeSize;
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
  }): Promise<Costume> {
    const cleanSizeLabel = (input.size_label || input.size || "Free Size").trim();
    const resolvedCategory: SizeCategory =
      input.size_category ?? autoCategorizeSize(cleanSizeLabel);
    const legacySize: CostumeSize =
      input.size ?? mapSizeToLegacyEnum(cleanSizeLabel, resolvedCategory);
    const purchaseAmount = Number(input.purchase_amount ?? 0);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const catPrefix = input.category.slice(0, 4).toUpperCase();
      const sku =
        input.sku?.trim().toUpperCase() ||
        `OSFD-${catPrefix}-${String(Date.now()).slice(-4)}`;

      const { data, error } = await supabase!
        .from("costumes")
        .insert({
          sku,
          name: input.name.trim(),
          category: input.category,
          size: legacySize,
          size_label: cleanSizeLabel,
          size_category: resolvedCategory,
          description: input.description?.trim() || null,
          photo_url: input.photo_url || null,
          photo_path: input.photo_path || null,
          total_quantity: input.total_quantity,
          cleaning_quantity: input.cleaning_quantity ?? 0,
          damaged_quantity: input.damaged_quantity ?? 0,
          lost_quantity: input.lost_quantity ?? 0,
          low_stock_threshold: input.low_stock_threshold ?? 2,
          rent_amount: input.rent_amount,
          purchase_amount: purchaseAmount,
          deposit_amount: input.deposit_amount,
          is_featured: Boolean(input.is_featured),
          created_by: input.created_by,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await supabase!.from("stock_movements").insert({
        costume_id: (data as Costume).id,
        movement_type: "initial",
        quantity_delta: input.total_quantity,
        note: "Initial stock added",
        created_by: input.created_by,
      });

      return data as Costume;
    }

    return localDb.createCostume({
      ...input,
      size: legacySize,
      size_label: cleanSizeLabel,
      size_category: resolvedCategory,
      purchase_amount: purchaseAmount,
    });
  },

  async updateCostume(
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
  ): Promise<Costume> {
    const normalizedUpdates = { ...updates };
    if (normalizedUpdates.size_label !== undefined && normalizedUpdates.size_label !== null) {
      const cleanLabel = normalizedUpdates.size_label.trim();
      normalizedUpdates.size_label = cleanLabel;
      const resolvedCat =
        normalizedUpdates.size_category ?? autoCategorizeSize(cleanLabel);
      normalizedUpdates.size_category = resolvedCat;
      if (!normalizedUpdates.size) {
        normalizedUpdates.size = mapSizeToLegacyEnum(cleanLabel, resolvedCat);
      }
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!
        .from("costumes")
        .update(normalizedUpdates)
        .eq("id", id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return data as Costume;
    }

    return localDb.updateCostume(id, normalizedUpdates);
  },

  async adjustCostumeStock(input: {
    costume_id: string;
    movement_type: StockMovementType;
    quantity: number;
    note?: string;
    user_id: string;
  }): Promise<Costume> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: current, error: fetchErr } = await supabase!
        .from("costumes")
        .select("*")
        .eq("id", input.costume_id)
        .single();
      if (fetchErr || !current) throw new Error("Costume not found.");

      const c = { ...(current as Costume) };
      const qty = Math.max(1, Math.floor(input.quantity));

      if (input.movement_type === "restock") c.total_quantity += qty;
      if (input.movement_type === "sent_to_cleaning") c.cleaning_quantity += qty;
      if (input.movement_type === "cleaned")
        c.cleaning_quantity = Math.max(0, c.cleaning_quantity - qty);
      if (input.movement_type === "marked_damaged") c.damaged_quantity += qty;
      if (input.movement_type === "repaired")
        c.damaged_quantity = Math.max(0, c.damaged_quantity - qty);
      if (input.movement_type === "marked_lost") c.lost_quantity += qty;
      if (input.movement_type === "found")
        c.lost_quantity = Math.max(0, c.lost_quantity - qty);

      if (
        c.cleaning_quantity + c.damaged_quantity + c.lost_quantity >
        c.total_quantity
      ) {
        throw new Error(
          "Adjustment exceeds total stock units available on shelf."
        );
      }

      const { data: updated, error: updErr } = await supabase!
        .from("costumes")
        .update({
          total_quantity: c.total_quantity,
          cleaning_quantity: c.cleaning_quantity,
          damaged_quantity: c.damaged_quantity,
          lost_quantity: c.lost_quantity,
        })
        .eq("id", input.costume_id)
        .select("*")
        .single();
      if (updErr) throw new Error(updErr.message);

      await supabase!.from("stock_movements").insert({
        costume_id: input.costume_id,
        movement_type: input.movement_type,
        quantity_delta: qty,
        note: input.note?.trim() || null,
        created_by: input.user_id,
      });

      return updated as Costume;
    }

    return localDb.adjustCostumeStock(input);
  },

  async deleteCostume(
    id: string,
    isOwner: boolean
  ): Promise<{ mode: "deleted" | "archived" }> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { count } = await supabase!
        .from("order_items")
        .select("id", { count: "exact", head: true })
        .eq("costume_id", id);

      // If Owner and costume has never been used in any order, hard-delete cleanly
      if (isOwner && (count ?? 0) === 0) {
        const { error } = await supabase!
          .from("costumes")
          .delete()
          .eq("id", id);
        if (!error) return { mode: "deleted" };
      }

      // Otherwise archive (soft-delete) so historical invoices stay intact
      const { error: archErr } = await supabase!
        .from("costumes")
        .update({ is_active: false, is_featured: false })
        .eq("id", id);
      if (archErr) throw new Error(archErr.message);
      return { mode: "archived" };
    }

    return localDb.deleteCostume(id);
  },

  // ---------------- ORDERS ----------------
  async listOrders(): Promise<OrderListItem[]> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!
        .from("orders")
        .select(
          "*, order_items(quantity, item_status), tracking_links(is_active, total_views, first_opened_at)"
        )
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);

      return ((data ?? []) as Array<
        Order & {
          order_items: Array<{ quantity: number; item_status?: OrderStatus }>;
          tracking_links: Array<{
            is_active: boolean;
            total_views: number;
            first_opened_at: string | null;
          }>;
        }
      >).map((row) => {
        const activeLink = row.tracking_links?.find((l) => l.is_active);
        const activeItems = (row.order_items ?? []).filter(
          (i) => i.item_status !== "cancelled"
        );
        return {
          ...row,
          item_count: activeItems.length,
          total_units: activeItems.reduce(
            (sum, i) => sum + Number(i.quantity || 0),
            0
          ),
          financials: computeOrderFinancials(row),
          tracking_total_views: activeLink?.total_views ?? 0,
          tracking_first_opened_at: activeLink?.first_opened_at ?? null,
        };
      });
    }

    return localDb.listOrders();
  },

  async getOrderDetail(orderId: string): Promise<OrderDetail | null> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: order, error } = await supabase!
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (error || !order) return null;

      const [groupsRes, itemsRes, histRes, payRes, linksRes, visitsRes] =
        await Promise.all([
          supabase!
            .from("order_groups")
            .select("*")
            .eq("order_id", orderId)
            .neq("status", "cancelled")
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true }),
          supabase!
            .from("order_items")
            .select("*")
            .eq("order_id", orderId)
            .neq("item_status", "cancelled")
            .order("created_at", { ascending: true }),
          supabase!
            .from("order_status_history")
            .select("*, profile:profiles(full_name)")
            .eq("order_id", orderId)
            .order("created_at", { ascending: true }),
          supabase!
            .from("order_payments")
            .select("*")
            .eq("order_id", orderId)
            .order("created_at", { ascending: true }),
          supabase!
            .from("tracking_links")
            .select("*")
            .eq("order_id", orderId)
            .order("created_at", { ascending: false }),
          supabase!
            .from("tracking_visits")
            .select("id, tracking_link_id, order_id, visited_at, device_type, browser_family, is_first_open")
            .eq("order_id", orderId)
            .order("visited_at", { ascending: false })
            .limit(30),
        ]);

      const links = (linksRes.data ?? []) as TrackingLink[];
      const tracking_link = links.find((l) => l.is_active) ?? links[0] ?? null;
      const history = ((histRes.data ?? []) as Array<
        OrderStatusHistory & { profile?: { full_name?: string } | null }
      >).map((h) => ({
        ...h,
        changed_by_name: h.profile?.full_name ?? "System",
      }));

      return {
        ...(order as Order),
        groups: (groupsRes.data ?? []) as OrderGroup[],
        items: (itemsRes.data ?? []) as OrderItem[],
        history,
        payments: (payRes.data ?? []) as OrderPayment[],
        tracking_link,
        tracking_visits: (visitsRes.data ?? []) as TrackingVisit[],
        financials: computeOrderFinancials(order as Order),
      };
    }

    return localDb.getOrderDetail(orderId);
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
  }) {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!.rpc("create_order_atomic_v2", {
        p_customer_type: input.customer_type,
        p_customer_name: input.customer_name,
        p_organization_name: input.organization_name ?? null,
        p_customer_phone: input.customer_phone,
        p_customer_address: input.customer_address ?? null,
        p_student_names: input.student_names ?? null,
        p_internal_notes: input.internal_notes ?? null,
        p_event_name: input.event_name ?? null,
        p_event_date: input.event_date,
        p_pickup_date: input.pickup_date,
        p_return_date: input.return_date,
        p_fulfillment_method: input.fulfillment_method,
        p_discount_amount: input.discount_amount ?? 0,
        p_advance_paid: input.advance_paid ?? 0,
        p_deposit_paid: input.deposit_paid ?? 0,
        p_payment_method: input.payment_method ?? "cash",
        p_items: input.items,
        p_initial_status: input.initial_status ?? "booked",
        p_groups: input.groups ?? [],
        p_deposit_override:
          input.customer_type === "school"
            ? 0
            : input.deposit_override !== undefined
              ? input.deposit_override
              : null,
      });
      if (error) throw new Error(error.message);
      const created = data as {
        order_id: string;
        order_number: string;
        tracking_token: string;
        status?: OrderStatus;
      };
      const deliveryCharge = Math.max(0, Number(input.delivery_charge ?? 0));
      if (deliveryCharge > 0 && created?.order_id) {
        const { error: dcErr } = await supabase!
          .from("orders")
          .update({ delivery_charge: deliveryCharge, updated_by: input.user_id })
          .eq("id", created.order_id);
        if (dcErr) throw new Error(dcErr.message);
      }
      return created;
    }

    return localDb.createOrderAtomic(input);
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
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!.rpc("update_order_atomic", {
        p_order_id: input.order_id,
        p_customer_name: input.customer_name,
        p_organization_name: input.organization_name ?? null,
        p_customer_phone: input.customer_phone,
        p_customer_address: input.customer_address ?? null,
        p_student_names: input.student_names ?? null,
        p_internal_notes: input.internal_notes ?? null,
        p_event_name: input.event_name ?? null,
        p_event_date: input.event_date,
        p_pickup_date: input.pickup_date,
        p_return_date: input.return_date,
        p_fulfillment_method: input.fulfillment_method,
        p_discount_amount: input.discount_amount ?? 0,
        p_items: input.items,
        p_groups: input.groups ?? [],
        p_deposit_override:
          input.deposit_override !== undefined ? input.deposit_override : null,
      });
      if (error) throw new Error(error.message);

      const res = data as {
        removed_item_ids?: string[];
        removed_group_ids?: string[];
      } | null;

      if (res?.removed_item_ids?.length) {
        await supabase!
          .from("order_items")
          .delete()
          .eq("order_id", input.order_id)
          .in("id", res.removed_item_ids);
      }
      if (res?.removed_group_ids?.length) {
        await supabase!
          .from("order_groups")
          .delete()
          .eq("order_id", input.order_id)
          .in("id", res.removed_group_ids);
      }

      if (input.delivery_charge !== undefined) {
        const deliveryCharge = Math.max(0, Number(input.delivery_charge) || 0);
        const { error: dcErr } = await supabase!
          .from("orders")
          .update({ delivery_charge: deliveryCharge, updated_by: input.user_id })
          .eq("id", input.order_id);
        if (dcErr) throw new Error(dcErr.message);
      }

      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found after update.");
      return detail;
    }

    return localDb.updateOrderAtomic(input);
  },

  async updateOrderDeliveryCharge(
    orderId: string,
    deliveryCharge: number,
    userId: string
  ): Promise<OrderDetail> {
    const clean = Math.max(0, Number(deliveryCharge) || 0);
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase!
        .from("orders")
        .update({ delivery_charge: clean, updated_by: userId })
        .eq("id", orderId);
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(orderId);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.updateOrderDeliveryCharge(orderId, clean, userId);
  },

  async deleteOrder(orderId: string, isOwner: boolean): Promise<void> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: existing, error: fetchErr } = await supabase!
        .from("orders")
        .select("id, status")
        .eq("id", orderId)
        .single();
      if (fetchErr || !existing) throw new Error("Order not found.");

      if (!isOwner && !["booked", "cancelled"].includes(existing.status)) {
        throw new Error(
          "FORBIDDEN: Only the Owner can delete orders once packed, delivered, or settled."
        );
      }

      const { error } = await supabase!
        .from("orders")
        .delete()
        .eq("id", orderId);
      if (error) throw new Error(error.message);
      return;
    }

    localDb.deleteOrder(orderId, isOwner);
  },

  async toggleOrderItemStatus(input: {
    order_id: string;
    item_id: string;
    is_packed?: boolean;
    item_status?: OrderStatus;
    group_id?: string | null;
    update_group?: boolean;
  }): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase!.rpc("toggle_order_item_status", {
        p_order_id: input.order_id,
        p_item_id: input.item_id,
        p_is_packed: input.is_packed ?? null,
        p_item_status: input.item_status ?? null,
        p_group_id: input.group_id ?? null,
        p_update_group: Boolean(input.update_group),
      });
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.toggleOrderItemStatus(input);
  },

  async createOrderGroup(input: {
    order_id: string;
    group_name: string;
    teacher_name?: string | null;
    notes?: string | null;
  }): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: existing } = await supabase!
        .from("order_groups")
        .select("sort_order")
        .eq("order_id", input.order_id)
        .order("sort_order", { ascending: false })
        .limit(1);
      const nextSort = ((existing?.[0]?.sort_order as number | undefined) ?? 0) + 1;

      const { error } = await supabase!.from("order_groups").insert({
        order_id: input.order_id,
        group_name: input.group_name.trim(),
        teacher_name: input.teacher_name?.trim() || null,
        notes: input.notes?.trim() || null,
        status: "booked",
        sort_order: nextSort,
      });
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.createOrderGroup(input);
  },

  async updateOrderGroup(input: {
    order_id: string;
    group_id: string;
    status?: OrderStatus;
    group_name?: string;
    teacher_name?: string | null;
    notes?: string | null;
  }): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (input.status) {
        const { error } = await supabase!.rpc("update_order_group_status", {
          p_order_id: input.order_id,
          p_group_id: input.group_id,
          p_status: input.status,
        });
        if (error) throw new Error(error.message);
      }
      if (
        input.group_name !== undefined ||
        input.teacher_name !== undefined ||
        input.notes !== undefined
      ) {
        const patch: Record<string, unknown> = {};
        if (input.group_name !== undefined) patch.group_name = input.group_name.trim();
        if (input.teacher_name !== undefined)
          patch.teacher_name = input.teacher_name?.trim() || null;
        if (input.notes !== undefined) patch.notes = input.notes?.trim() || null;
        const { error } = await supabase!
          .from("order_groups")
          .update(patch)
          .eq("id", input.group_id)
          .eq("order_id", input.order_id);
        if (error) throw new Error(error.message);
      }
      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.updateOrderGroup(input);
  },

  async deleteOrderGroup(orderId: string, groupId: string): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase!
        .from("order_items")
        .update({ group_id: null })
        .eq("order_id", orderId)
        .eq("group_id", groupId);
      const { error } = await supabase!
        .from("order_groups")
        .delete()
        .eq("id", groupId)
        .eq("order_id", orderId);
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(orderId);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.deleteOrderGroup(orderId, groupId);
  },

  async transitionOrderStatus(input: {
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
  }): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase!.rpc("transition_order_status", {
        p_order_id: input.order_id,
        p_to_status: input.to_status,
        p_note: input.note ?? null,
        p_late_fee: input.late_fee ?? null,
        p_damage_charge: input.damage_charge ?? null,
        p_deposit_refunded: input.deposit_refunded ?? null,
        p_refund_method: input.refund_method ?? "cash",
        p_return_items: input.return_items ?? null,
      });
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found after transition.");
      return detail;
    }

    return localDb.transitionOrderStatus(input);
  },

  async recordOrderPayment(input: {
    order_id: string;
    payment_type: PaymentType;
    amount: number;
    method: PaymentMethod;
    reference_note?: string;
    user_id: string;
  }): Promise<OrderDetail> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase!.rpc("record_order_payment", {
        p_order_id: input.order_id,
        p_payment_type: input.payment_type,
        p_amount: input.amount,
        p_method: input.method,
        p_reference_note: input.reference_note ?? null,
      });
      if (error) throw new Error(error.message);
      const detail = await this.getOrderDetail(input.order_id);
      if (!detail) throw new Error("Order not found.");
      return detail;
    }

    return localDb.recordOrderPayment(input);
  },

  // ---------------- TRACKING & PUBLIC ACCESS ----------------
  async revokeOrRegenerateTrackingLink(
    orderId: string,
    action: "revoke" | "regenerate",
    ownerId: string
  ) {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase!.rpc(
        "revoke_or_regenerate_tracking_link",
        {
          p_order_id: orderId,
          p_action: action,
        }
      );
      if (error) throw new Error(error.message);
      return data as { action: string; token: string | null; expires_at?: string | null };
    }

    return localDb.revokeOrRegenerateTrackingLink(orderId, action, ownerId);
  },

  async getPublicTrackingByToken(rawToken: string): Promise<PublicTrackingPayload> {
    const tokenHash = hashToken(rawToken);
    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data, error } = await client!.rpc("get_public_tracking_by_token", {
        p_token_hash: tokenHash,
      });
      if (error || !data) {
        return {
          state: "not_found",
          shop_name: "Om Sai Fancy Dress",
          shop_phone: "",
          shop_whatsapp: "",
        };
      }
      return data as PublicTrackingPayload;
    }

    return localDb.getPublicTrackingByTokenHash(tokenHash);
  },

  async logTrackingVisit(input: {
    raw_token: string;
    device_type: DeviceKind;
    browser_family: string;
    ip_hash: string;
  }) {
    const tokenHash = hashToken(input.raw_token);
    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data, error } = await client!.rpc("log_tracking_visit", {
        p_token_hash: tokenHash,
        p_device_type: input.device_type,
        p_browser_family: input.browser_family,
        p_ip_hash: input.ip_hash,
      });
      if (error) throw new Error(error.message);
      return data as {
        counted: boolean;
        is_first_open?: boolean;
        total_views?: number;
        reason?: string;
      };
    }

    return localDb.logTrackingVisit({
      token_hash: tokenHash,
      device_type: input.device_type,
      browser_family: input.browser_family,
      ip_hash: input.ip_hash,
    });
  },

  async checkRateLimit(
    bucketKey: string,
    limit: number,
    windowSeconds: number
  ): Promise<{ allowed: boolean; remaining: number; retry_after: number }> {
    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data, error } = await client!.rpc("check_rate_limit", {
        p_bucket_key: bucketKey,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });
      if (error || !data) {
        return { allowed: true, remaining: limit, retry_after: 0 };
      }
      return data as { allowed: boolean; remaining: number; retry_after: number };
    }

    return localDb.checkRateLimit(bucketKey, limit, windowSeconds);
  },

  // ---------------- NOTIFICATIONS, SHOWCASE & REPORTS ----------------
  async listNotifications(limit = 20): Promise<DashboardNotification[]> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase!
        .from("dashboard_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      return (data ?? []) as DashboardNotification[];
    }
    return localDb.listNotifications(limit);
  },

  async markNotificationsRead(id?: string): Promise<void> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      let query = supabase!
        .from("dashboard_notifications")
        .update({ is_read: true })
        .eq("is_read", false);
      if (id) query = query.eq("id", id);
      await query;
      return;
    }
    localDb.markNotificationsRead(id);
  },

  async getPublicShowcaseCostumes(): Promise<ShowcaseCostume[]> {
    if (isSupabaseConfigured()) {
      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data } = await client!.rpc("get_public_showcase_costumes");
      if (Array.isArray(data) && data.length > 0) {
        return data as ShowcaseCostume[];
      }
    }
    return localDb.getPublicShowcaseCostumes();
  },

  async getOwnerReport(
    startDate: string,
    endDate: string
  ): Promise<OwnerReportSummary> {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: orders, error } = await supabase!
        .from("orders")
        .select("*, order_items(*)")
        .gte("pickup_date", startDate)
        .lte("pickup_date", endDate);
      if (error) throw new Error(error.message);

      const list = (orders ?? []) as Array<Order & { order_items: OrderItem[] }>;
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

      for (const o of list) {
        const fin = computeOrderFinancials(o);
        totalCollected += fin.total_collected;
        pendingBalances += fin.balance_due;
        lateFees += Number(o.late_fee || 0);
        damageCharges += Number(o.damage_charge || 0);
        depositRefunded += Number(o.deposit_refunded || 0);

        if (o.status !== "cancelled") {
          grossRent += Number(o.total_rent || 0);
          if (["booked", "packed", "delivered", "returned", "cleaned"].includes(o.status)) {
            depositsHeld += Math.max(
              0,
              Number(o.deposit_paid || 0) - Number(o.deposit_refunded || 0)
            );
          }
          for (const it of o.order_items ?? []) {
            const prev = costumeStats.get(it.costume_id) ?? {
              costume_id: it.costume_id,
              name: it.costume_name_snapshot,
              category: it.category_snapshot,
              size: it.size_snapshot,
              units_booked: 0,
              rent_generated: 0,
            };
            prev.units_booked += Number(it.quantity);
            prev.rent_generated += Number(it.line_rent_total);
            costumeStats.set(it.costume_id, prev);

            const cPrev = catStats.get(it.category_snapshot) ?? {
              category: it.category_snapshot,
              units_booked: 0,
              rent_generated: 0,
            };
            cPrev.units_booked += Number(it.quantity);
            cPrev.rent_generated += Number(it.line_rent_total);
            catStats.set(it.category_snapshot, cPrev);
          }
        }
      }

      return {
        period_start: startDate,
        period_end: endDate,
        total_orders: list.length,
        school_orders: list.filter((o) => o.customer_type === "school").length,
        individual_orders: list.filter((o) => o.customer_type === "individual").length,
        cancelled_orders: list.filter((o) => o.status === "cancelled").length,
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
    }

    return localDb.getOwnerReport(startDate, endDate);
  },
};
