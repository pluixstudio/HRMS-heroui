import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";

type AppUser = NonNullable<Session["user"]>;

/** Returns `null` if allowed, otherwise a short reason string. */
export async function getEmployeeDocumentAccessDeniedReason(
  user: AppUser,
  employeeId: string
): Promise<string | null> {
  const role = user.role;
  if (role === "admin") return null;

  if (role === "employee") {
    const me = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!me || me.id !== employeeId) return "Access denied";
    return null;
  }

  if (role === "manager") {
    const me = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    const target = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { managerId: true },
    });
    if (!me || !target || target.managerId !== me.id) {
      return "You can only manage documents for your direct reports.";
    }
    return null;
  }

  return "Access denied";
}

export function parseStoredDocumentPayload(fileUrl: string): {
  mime: string;
  buffer: Buffer;
} | null {
  const m = /^data:([^;,]+)(;[^,]*)?;base64,([\s\S]+)$/.exec(fileUrl);
  if (!m) return null;
  const mime = m[1].trim() || "application/octet-stream";
  try {
    const buffer = Buffer.from(m[3], "base64");
    return { mime, buffer };
  } catch {
    return null;
  }
}
