import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const deliveryChargeSchema = z.object({
  delivery_charge: z.number().min(0, "Delivery charge cannot be negative.").max(500000),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = deliveryChargeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid delivery charge amount.",
        },
        { status: 400 }
      );
    }

    const order = await repo.updateOrderDeliveryCharge(
      id,
      parsed.data.delivery_charge,
      auth.profile.id
    );
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not update delivery charge.",
      },
      { status: 400 }
    );
  }
}
