import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const updateOrderSchema = z.object({
  customer_name: z.string().min(2, "Customer name is required.").max(140),
  organization_name: z.string().max(160).optional().nullable(),
  customer_phone: z.string().min(7, "Valid phone number is required.").max(30),
  customer_address: z.string().max(300).optional().nullable(),
  student_names: z.string().max(2000).optional().nullable(),
  internal_notes: z.string().max(1000).optional().nullable(),
  event_name: z.string().max(140).optional().nullable(),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid event date."),
  pickup_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid pickup date."),
  return_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid return date."),
  fulfillment_method: z.enum(["pickup", "delivery"]).default("pickup"),
  discount_amount: z.number().min(0).max(500000).optional().default(0),
  delivery_charge: z.number().min(0).max(500000).optional(),
  deposit_override: z.number().min(0).max(500000).optional().nullable(),
  groups: z
    .array(
      z.object({
        id: z.string().uuid().optional().nullable(),
        temp_key: z.string().min(1).max(60),
        group_name: z.string().min(1, "Group name is required.").max(120),
        teacher_name: z.string().max(120).optional().nullable(),
        notes: z.string().max(400).optional().nullable(),
      })
    )
    .optional()
    .default([]),
  items: z
    .array(
      z.object({
        id: z.string().uuid().optional().nullable(),
        costume_id: z.string().uuid("Invalid costume ID."),
        quantity: z.number().int().min(1).max(500),
        rate_type: z.enum(["rental", "purchase"]).optional().default("rental"),
        unit_rate: z.number().min(0).max(500000).optional().nullable(),
        group_key: z.string().max(60).optional().nullable(),
      })
    )
    .min(1, "Please keep at least one costume in the order."),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const order = await repo.getOrderDetail(id);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json({ order });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order update." },
        { status: 400 }
      );
    }

    if (parsed.data.return_date < parsed.data.pickup_date) {
      return NextResponse.json(
        { error: "Return date must be on or after pickup date." },
        { status: 400 }
      );
    }

    const order = await repo.updateOrderAtomic({
      order_id: id,
      ...parsed.data,
      user_id: auth.profile.id,
    });

    return NextResponse.json({ order });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not update order.";
    const isStockConflict = message.includes("INSUFFICIENT_STOCK");
    return NextResponse.json(
      {
        error: message.replace(/^(INSUFFICIENT_STOCK|ORDER_LOCKED):\s*/, ""),
        code: isStockConflict ? "INSUFFICIENT_STOCK" : "ORDER_UPDATE_ERROR",
      },
      { status: isStockConflict ? 409 : 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    await repo.deleteOrder(id, auth.profile.role === "owner");
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not delete order.";
    const isForbidden = message.includes("FORBIDDEN");
    return NextResponse.json(
      { error: message.replace(/^FORBIDDEN:\s*/, "") },
      { status: isForbidden ? 403 : 400 }
    );
  }
}
