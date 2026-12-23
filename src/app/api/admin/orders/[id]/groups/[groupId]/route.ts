import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const patchGroupSchema = z.object({
  status: z
    .enum(["booked", "packed", "delivered", "returned", "cleaned", "closed"])
    .optional(),
  group_name: z.string().min(1).max(120).optional(),
  teacher_name: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; groupId: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id, groupId } = await context.params;
    const body = await request.json();
    const parsed = patchGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid group update." },
        { status: 400 }
      );
    }

    const order = await repo.updateOrderGroup({
      order_id: id,
      group_id: groupId,
      ...parsed.data,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to update group.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; groupId: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const { id, groupId } = await context.params;
    const order = await repo.deleteOrderGroup(id, groupId);
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to delete group.",
      },
      { status: 400 }
    );
  }
}
