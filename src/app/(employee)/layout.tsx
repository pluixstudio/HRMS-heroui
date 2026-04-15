import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminManagerShell } from "@/components/layout/AdminManagerShell";

/**
 * Same `AdminManagerShell` as admin/manager (`h-screen` flex shell; top bar + `<main>` padding via inline styles).
 */
export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  return <AdminManagerShell>{children}</AdminManagerShell>;
}
