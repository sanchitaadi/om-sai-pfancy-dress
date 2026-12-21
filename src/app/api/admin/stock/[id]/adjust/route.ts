import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const adjustSchema = z.object({
  movement_type: z.enum([
    "restock",
    "sent_to_cleaning",
    "cleaned",
    "marked_damaged",
    "repaired",
    "marked_lost",
    "found",
  ]),
  quantity: z.number().int().min(1).max(500),
  note: z.string().max(300).optional(),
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
    const parsed = adjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid adjustment." },
        { status: 400 }
      );
    }

    const costume = await repo.adjustCostumeStock({
      costume_id: id,
      movement_type: parsed.data.movement_type,
      quantity: parsed.data.quantity,
      note: parsed.data.note,
      user_id: auth.profile.id,
    });
    return NextResponse.json({ costume });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Stock adjustment failed." },
      { status: 400 }
    );
  }
}
