import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminManagerShell } from "@/components/layout/AdminManagerShell";

/** Same shell, topbar, and spacing as the admin app; nav comes from `getLayoutNavForRole("employee")`. */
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
