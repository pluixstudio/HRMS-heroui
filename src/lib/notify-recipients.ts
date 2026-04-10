import { UserRole, UserStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function activeAdminUserIds(): Promise<string[]> {
  const rows = await prisma.user.findMany({
    where: { role: UserRole.ADMIN, status: UserStatus.ACTIVE },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
