import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start") || todayISO();
  const end = searchParams.get("end") || start;
  const excludeOrderId = searchParams.get("excludeOrderId") || undefined;

  if (end < start) {
    return NextResponse.json(
      { error: "Return date must be on or after pickup date." },
      { status: 400 }
    );
  }

  try {
    const costumes = await repo.listCostumesWithAvailability(
      start,
      end,
      excludeOrderId
    );
    return NextResponse.json({ costumes, start, end });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to compute availability.",
      },
      { status: 500 }
    );
  }
}
