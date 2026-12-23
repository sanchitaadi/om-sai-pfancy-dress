import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const createGroupSchema = z.object({
  group_name: z.string().min(1, "Group / Dance name is required.").max(120),
  teacher_name: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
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
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid group details." },
        { status: 400 }
      );
    }

    const order = await repo.createOrderGroup({
      order_id: id,
      group_name: parsed.data.group_name,
      teacher_name: parsed.data.teacher_name,
      notes: parsed.data.notes,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to create group.",
      },
      { status: 400 }
    );
  }
}
