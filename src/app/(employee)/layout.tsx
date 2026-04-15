import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminManagerShell } from "@/components/layout/AdminManagerShell";

/**
 * Same `AdminManagerShell` as admin/manager: one `<main>` with `px-[100px] py-6`
 * — no separate employee padding layer.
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
