import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminManagerShell } from "@/components/layout/AdminManagerShell";

/** Same shell, topbar, and spacing as the admin app; nav comes from `getLayoutNavForRole("manager")`. */
export default async function ManagerLayout({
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
  if (session.user.role !== "admin" && session.user.role !== "manager") {
    redirect("/me/dashboard");
  }
  return <AdminManagerShell>{children}</AdminManagerShell>;
}
