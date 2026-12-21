import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createManagedUser,
  listAllUsers,
  requireApiOwner,
} from "@/lib/auth";

const createUserSchema = z.object({
  full_name: z.string().min(2, "Full name is required."),
  email: z.string().email("Valid email address is required."),
  phone: z.string().max(25).optional().nullable(),
  password: z.string().min(8, "Password must be at least 8 characters."),
  role: z.enum(["owner", "staff"]),
});

export async function GET() {
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  try {
    const users = await listAllUsers();
    return NextResponse.json({ users });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list users." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const user = await createManagedUser({
      ...parsed.data,
      created_by: auth.profile.id,
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create account." },
      { status: 400 }
    );
  }
}
