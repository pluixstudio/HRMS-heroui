import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be 2MB or smaller" },
      { status: 400 }
    );
  }
  const type = file.type || "";
  if (!ALLOWED.has(type)) {
    return NextResponse.json(
      { error: "Use JPG, PNG, WebP, or GIF" },
      { status: 400 }
    );
  }

  const ext =
    type === "image/jpeg"
      ? ".jpg"
      : type === "image/png"
        ? ".png"
        : type === "image/webp"
          ? ".webp"
          : ".gif";

  const buf = Buffer.from(await file.arrayBuffer());
  const name = `${session.user.id.slice(0, 8)}-${randomUUID()}${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads", "avatars");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);

  return NextResponse.json({
    url: `/uploads/avatars/${name}`,
  });
}
