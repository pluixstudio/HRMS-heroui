import { NextResponse, type NextRequest } from "next/server";
import { signIn } from "@/lib/auth";
import {
  PREVIEW_SEED_EMAIL_BY_ROLE,
  parsePreviewRole,
} from "@/lib/preview-role";

/** Must match `SEED_PASSWORD` in prisma/seed.ts */
const SEED_PREVIEW_PASSWORD = "Admin123!";

export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse("Not found", { status: 404 });
  }

  const role = parsePreviewRole(process.env.PREVIEW_ROLE);
  if (!role) {
    return new NextResponse("PREVIEW_ROLE must be admin, manager, or employee", {
      status: 400,
    });
  }

  const email = PREVIEW_SEED_EMAIL_BY_ROLE[role];
  const callbackUrl =
    req.nextUrl.searchParams.get("callbackUrl") ?? "/";

  await signIn("credentials", {
    email,
    password: SEED_PREVIEW_PASSWORD,
    remember: "true",
    redirectTo: callbackUrl,
  });
}
