import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const paymentSchema = z.object({
  payment_type: z.enum([
    "advance",
    "deposit",
    "balance",
    "late_fee",
    "damage_charge",
    "deposit_refund",
  ]),
  amount: z.number().positive("Amount must be greater than zero.").max(500000),
  method: z.enum(["cash", "upi", "card", "bank_transfer"]).default("cash"),
  reference_note: z.string().max(240).optional(),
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
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment entry." },
        { status: 400 }
      );
    }

    const order = await repo.recordOrderPayment({
      order_id: id,
      ...parsed.data,
      user_id: auth.profile.id,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record payment." },
      { status: 400 }
    );
  }
}
