import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Best-effort audit row; never fails the caller (e.g. missing user FK / P2003). */
export async function safeCreateAuditLog(
  data: Prisma.AuditLogUncheckedCreateInput
): Promise<void> {
  try {
    await prisma.auditLog.create({ data });
  } catch (e) {
    console.warn("Audit log skipped:", e);
  }
}

export async function safeCreateAuditLogInTransaction(
  tx: Prisma.TransactionClient,
  data: Prisma.AuditLogUncheckedCreateInput
): Promise<void> {
  try {
    await tx.auditLog.create({ data });
  } catch (e) {
    console.warn("Audit log skipped:", e);
  }
}
