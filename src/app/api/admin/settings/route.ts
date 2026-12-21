import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth, requireApiOwner } from "@/lib/auth";
import { repo } from "@/lib/repository";

const settingsSchema = z.object({
  shop_name: z.string().min(2).max(120),
  tagline: z.string().min(2).max(200),
  public_phone: z.string().min(7).max(30),
  whatsapp_number: z.string().min(10).max(20),
  invoice_address: z.string().min(5).max(300),
  invoice_footer_terms: z.string().min(5).max(800),
  default_daily_late_fee: z.number().min(0).max(50000),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const settings = await repo.getShopSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid shop settings." },
        { status: 400 }
      );
    }

    const settings = await repo.updateShopSettings(parsed.data, auth.profile.id);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings." },
      { status: 400 }
    );
  }
}
