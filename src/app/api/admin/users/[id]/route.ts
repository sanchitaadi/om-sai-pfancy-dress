import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiOwner, updateManagedUser } from "@/lib/auth";

const updateUserSchema = z.object({
  full_name: z.string().min(2).optional(),
  phone: z.string().max(25).optional().nullable(),
  role: z.enum(["owner", "staff"]).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(8, "Password must be at least 8 characters.").optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiOwner();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const user = await updateManagedUser(id, parsed.data);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user." },
      { status: 400 }
    );
  }
}
