/**
 * Set passwordHash for all users (dev convenience when seed already ran).
 * Usage: npx tsx scripts/update-passwords.ts
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

const PASSWORD = process.env.SEED_PASSWORD ?? "Password123!";

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const r = await prisma.user.updateMany({ data: { passwordHash } });
  console.log(`Updated passwordHash for ${r.count} user(s). Password: ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
