import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminManagerShell } from "@/components/layout/AdminManagerShell";

/**
 * Admin workspace routes. Managers may access shared modules (e.g. People, Time)
 * per RBAC; employees are redirected to self-service.
 * Shell: `AdminManagerShell` — horizontal padding only on `<main>` (`padding: 24px 100px`).
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.role === "employee") {
    redirect("/me/dashboard");
  }
  return <AdminManagerShell>{children}</AdminManagerShell>;
}
