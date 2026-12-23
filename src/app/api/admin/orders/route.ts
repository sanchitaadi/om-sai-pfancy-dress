import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const createOrderSchema = z.object({
  customer_type: z.enum(["school", "individual"]),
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
  initial_status: z.enum(["booked", "delivered"]).optional().default("booked"),
  discount_amount: z.number().min(0).max(500000).optional().default(0),
  delivery_charge: z.number().min(0).max(500000).optional().default(0),
  deposit_override: z.number().min(0).max(500000).optional().nullable(),
  advance_paid: z.number().min(0).max(500000).optional().default(0),
  deposit_paid: z.number().min(0).max(500000).optional().default(0),
  payment_method: z
    .enum(["cash", "upi", "card", "bank_transfer"])
    .optional()
    .default("cash"),
  groups: z
    .array(
      z.object({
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
        costume_id: z.string().uuid("Invalid costume ID."),
        quantity: z.number().int().min(1).max(500),
        rate_type: z.enum(["rental", "purchase"]).optional().default("rental"),
        unit_rate: z.number().min(0).max(500000).optional().nullable(),
        group_key: z.string().max(60).optional().nullable(),
      })
    )
    .min(1, "Please add at least one costume."),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const orders = await repo.listOrders();
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details." },
        { status: 400 }
      );
    }

    if (parsed.data.return_date < parsed.data.pickup_date) {
      return NextResponse.json(
        { error: "Return date must be on or after pickup date." },
        { status: 400 }
      );
    }

    const result = await repo.createOrderAtomic({
      ...parsed.data,
      user_id: auth.profile.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not book order.";
    const isStockConflict = message.includes("INSUFFICIENT_STOCK");
    return NextResponse.json(
      {
        error: message.replace(/^INSUFFICIENT_STOCK:\s*/, ""),
        code: isStockConflict ? "INSUFFICIENT_STOCK" : "ORDER_CREATE_ERROR",
      },
      { status: isStockConflict ? 409 : 400 }
    );
  }
}
