import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { repo } from "@/lib/repository";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const notifications = await repo.listNotifications(25);
  return NextResponse.json({ notifications });
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    await repo.markNotificationsRead(body.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to mark read." }, { status: 500 });
  }
}
