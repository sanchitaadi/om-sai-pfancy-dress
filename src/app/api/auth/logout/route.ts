import { NextResponse } from "next/server";
import { signOutCurrentUser } from "@/lib/auth";

export async function POST() {
  await signOutCurrentUser();
  return NextResponse.json({ ok: true });
}
