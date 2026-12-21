import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { isLocalPreviewMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an image file." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const objectPath = `costumes/${fileName}`;
      const { error } = await supabase!.storage
        .from("costume-photos")
        .upload(objectPath, bytes, {
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      const { data: pub } = supabase!.storage
        .from("costume-photos")
        .getPublicUrl(objectPath);
      return NextResponse.json({
        photo_url: pub.publicUrl,
        photo_path: objectPath,
      });
    }

    if (isLocalPreviewMode()) {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, fileName), bytes);
      return NextResponse.json({
        photo_url: `/uploads/${fileName}`,
        photo_path: `uploads/${fileName}`,
      });
    }

    return NextResponse.json(
      { error: "Storage backend not configured." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to upload costume photo." },
      { status: 500 }
    );
  }
}
