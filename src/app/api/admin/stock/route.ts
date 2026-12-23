import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

const CATEGORY_ENUM = z.enum([
  "mythological",
  "freedom_fighters",
  "animals",
  "professions",
  "folk_dance",
  "historical",
  "superheroes",
  "seasonal_festive",
  "other",
]);

const SIZE_ENUM = z.enum([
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
]);

const SIZE_CATEGORY_ENUM = z.enum([
  "toddler",
  "kids_junior",
  "kids_senior",
  "pre_teen",
  "adult",
  "free_size",
  "custom",
]);

const createCostumeSchema = z.object({
  name: z.string().min(2, "Costume name must be at least 2 characters.").max(140),
  sku: z.string().max(40).optional(),
  category: CATEGORY_ENUM,
  size: SIZE_ENUM.optional(),
  size_label: z.string().min(1, "Size is required.").max(60).optional(),
  size_category: SIZE_CATEGORY_ENUM.optional(),
  description: z.string().max(600).optional().nullable(),
  photo_url: z.string().max(500).optional().nullable(),
  photo_path: z.string().max(300).optional().nullable(),
  total_quantity: z.number().int().min(0).max(5000),
  cleaning_quantity: z.number().int().min(0).max(5000).optional(),
  damaged_quantity: z.number().int().min(0).max(5000).optional(),
  lost_quantity: z.number().int().min(0).max(5000).optional(),
  low_stock_threshold: z.number().int().min(0).max(500).optional(),
  rent_amount: z.number().min(0).max(500000),
  purchase_amount: z.number().min(0).max(500000).optional().default(0),
  deposit_amount: z.number().min(0).max(500000),
  is_featured: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start") || todayISO();
  const end = searchParams.get("end") || start;

  if (end < start) {
    return NextResponse.json(
      { error: "End date must be on or after start date." },
      { status: 400 }
    );
  }

  try {
    const costumes = await repo.listCostumesWithAvailability(start, end);
    return NextResponse.json({ costumes, start, end });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load stock." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createCostumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid costume details." },
        { status: 400 }
      );
    }

    if (!parsed.data.size_label && !parsed.data.size) {
      return NextResponse.json(
        { error: "Please enter a costume size." },
        { status: 400 }
      );
    }

    const costume = await repo.createCostume({
      ...parsed.data,
      created_by: auth.profile.id,
    });
    return NextResponse.json({ costume }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create costume." },
      { status: 400 }
    );
  }
}
