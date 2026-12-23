import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const patchItemSchema = z.object({
  is_packed: z.boolean().optional(),
  item_status: z
    .enum(["booked", "packed", "delivered", "returned", "cleaned", "closed"])
    .optional(),
  group_id: z.string().uuid().nullable().optional(),
  update_group: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id, itemId } = await context.params;
    const body = await request.json();
    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid item update." },
        { status: 400 }
      );
    }

    const order = await repo.toggleOrderItemStatus({
      order_id: id,
      item_id: itemId,
      is_packed: parsed.data.is_packed,
      item_status: parsed.data.item_status,
      group_id: parsed.data.group_id,
      update_group: parsed.data.update_group ?? parsed.data.group_id !== undefined,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update costume status.",
      },
      { status: 400 }
    );
  }
}
