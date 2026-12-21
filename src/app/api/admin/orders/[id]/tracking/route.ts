import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiOwner } from "@/lib/auth";
import { repo } from "@/lib/repository";

const trackingActionSchema = z.object({
  action: z.enum(["revoke", "regenerate"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  // Strictly Owner-only on the server AND via Postgres RLS/RPC
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = trackingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const result = await repo.revokeOrRegenerateTrackingLink(
      id,
      parsed.data.action,
      auth.profile.id
    );
    const order = await repo.getOrderDetail(id);
    return NextResponse.json({ result, order });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update tracking link.",
      },
      { status: 400 }
    );
  }
}
