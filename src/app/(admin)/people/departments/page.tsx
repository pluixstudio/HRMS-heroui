import { redirect } from "next/navigation";

/** Departments live under Settings; keep this route for bookmarks. */
export default function DepartmentsRedirectPage() {
  redirect("/settings/departments");
}
