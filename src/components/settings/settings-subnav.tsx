"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/settings/company", label: "Company" },
  { href: "/settings/leave-types", label: "Leave Types" },
  { href: "/settings/roles", label: "Roles" },
  { href: "/settings/onboarding", label: "Onboarding" },
  { href: "/settings/integrations", label: "Integrations" },
] as const;

export function SettingsSubnav() {
  const pathname = usePathname();

  return (
    <nav
      className="-mx-1 flex flex-wrap gap-1 border-b border-gray-200 pb-px"
      aria-label="Settings sections"
    >
      {LINKS.map(({ href, label }) => {
        const active =
          pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "-mb-px rounded-t-md px-3 py-2 text-sm transition-colors",
              active
                ? "border-b-2 border-green-600 font-medium text-green-600"
                : "text-gray-600 hover:text-gray-900"
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
