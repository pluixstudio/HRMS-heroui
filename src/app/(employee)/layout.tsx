import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { EmployeeShell } from "@/components/layout/EmployeeShell";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  return <EmployeeShell>{children}</EmployeeShell>;
}
