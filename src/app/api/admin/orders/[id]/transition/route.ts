import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const transitionSchema = z.object({
  to_status: z.enum([
    "packed",
    "delivered",
    "returned",
    "cleaned",
    "closed",
    "cancelled",
  ]),
  note: z.string().max(400).optional(),
  late_fee: z.number().min(0).max(500000).optional(),
  damage_charge: z.number().min(0).max(500000).optional(),
  deposit_refunded: z.number().min(0).max(500000).optional(),
  refund_method: z.enum(["cash", "upi", "card", "bank_transfer"]).optional(),
  return_items: z
    .array(
      z.object({
        order_item_id: z.string().uuid(),
        returned_quantity: z.number().int().min(0),
        damaged_quantity: z.number().int().min(0),
        lost_quantity: z.number().int().min(0),
      })
    )
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = transitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update." },
        { status: 400 }
      );
    }

    const order = await repo.transitionOrderStatus({
      order_id: id,
      ...parsed.data,
      user_id: auth.profile.id,
      is_owner: auth.profile.role === "owner",
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update order status.",
      },
      { status: 400 }
    );
  }
}
