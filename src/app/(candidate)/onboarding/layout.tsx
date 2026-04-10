import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function EmployeeOnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/onboarding");
  }
  if (session.user.role !== "employee") {
    redirect("/me/dashboard");
  }
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-[80vh] w-full bg-[#F8FAFC] px-4 py-8 outline-none dark:bg-background sm:px-6"
    >
      <div className="mx-auto w-full max-w-2xl">{children}</div>
    </main>
  );
}
