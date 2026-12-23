import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

const updateCostumeSchema = z.object({
  name: z.string().min(2).max(140).optional(),
  category: z
    .enum([
      "mythological",
      "freedom_fighters",
      "animals",
      "professions",
      "folk_dance",
      "historical",
      "superheroes",
      "seasonal_festive",
      "other",
    ])
    .optional(),
  size: z
    .enum([
      "kids_2_4",
      "kids_5_7",
      "kids_8_10",
      "kids_11_13",
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL",
      "free_size",
    ])
    .optional(),
  size_label: z.string().min(1).max(60).optional(),
  size_category: z
    .enum([
      "toddler",
      "kids_junior",
      "kids_senior",
      "pre_teen",
      "adult",
      "free_size",
      "custom",
    ])
    .optional(),
  description: z.string().max(600).optional().nullable(),
  photo_url: z.string().max(500).optional().nullable(),
  photo_path: z.string().max(300).optional().nullable(),
  total_quantity: z.number().int().min(0).max(5000).optional(),
  cleaning_quantity: z.number().int().min(0).max(5000).optional(),
  damaged_quantity: z.number().int().min(0).max(5000).optional(),
  lost_quantity: z.number().int().min(0).max(5000).optional(),
  low_stock_threshold: z.number().int().min(0).max(500).optional(),
  rent_amount: z.number().min(0).max(500000).optional(),
  purchase_amount: z.number().min(0).max(500000).optional(),
  deposit_amount: z.number().min(0).max(500000).optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const detail = await repo.getCostumeDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Costume not found." }, { status: 404 });
  }
  return NextResponse.json(detail);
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
    const parsed = updateCostumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const costume = await repo.updateCostume(id, parsed.data);
    return NextResponse.json({ costume });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update costume." },
      { status: 400 }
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
    const result = await repo.deleteCostume(id, auth.profile.role === "owner");
    return NextResponse.json({ ok: true, mode: result.mode, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete costume." },
      { status: 400 }
    );
  }
}
