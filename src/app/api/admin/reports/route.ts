import { NextResponse } from "next/server";
import { requireApiOwner } from "@/lib/auth";
import { addDaysISO, todayISO } from "@/lib/constants";
import { repo } from "@/lib/repository";

export async function GET(request: Request) {
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start") || addDaysISO(todayISO(), -30);
  const end = searchParams.get("end") || addDaysISO(todayISO(), 30);

  try {
    const report = await repo.getOwnerReport(start, end);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load report." },
      { status: 500 }
    );
  }
}
