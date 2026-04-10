import { redirect } from "next/navigation";

export default function LeaveRequestRedirectPage() {
  redirect("/me/leave");
}
