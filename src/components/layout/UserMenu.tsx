"use client";

import * as React from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { useEffectivePreviewRole } from "@/hooks/use-effective-preview-role";
import { ChevronDown, LogOut, Settings, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function initials(name: string | null | undefined, email: string | null | undefined) {
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  if (email) return email.slice(0, 2).toUpperCase();
  return "U";
}

function roleLabel(role: string | undefined) {
  if (role === "admin") return "Administrator";
  if (role === "manager") return "Manager";
  if (role === "employee") return "Employee";
  return "User";
}

type UserMenuProps = {
  className?: string;
};

export function UserMenu({ className }: UserMenuProps) {
  const { data: session } = useSession();
  const effectiveRole = useEffectivePreviewRole("employee");
  const user = session?.user;

  if (!user) {
    return (
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-semibold text-white",
          className
        )}
        aria-hidden
      >
        U
      </div>
    );
  }

  const label = initials(user.name, user.email);
  const showSettings = effectiveRole === "admin";
  const profileHref =
    effectiveRole === "employee" || effectiveRole === "manager"
      ? "/me/profile"
      : "/people/employees";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex max-w-[min(100vw-8rem,280px)] cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2",
            className
          )}
          aria-label="Account menu"
        >
          <Avatar className="h-9 w-9 shrink-0 border border-gray-200 bg-green-600">
            {user.image ? (
              <AvatarImage src={user.image} alt="" />
            ) : null}
            <AvatarFallback className="bg-green-600 text-xs font-semibold text-white">
              {label}
            </AvatarFallback>
          </Avatar>
          <div className="hidden min-w-0 text-left sm:block">
            <p className="truncate text-sm font-medium text-gray-900">
              {user.name ?? user.email}
            </p>
            <p className="truncate text-xs text-gray-500">
              {roleLabel(effectiveRole)}
            </p>
          </div>
          <ChevronDown size={14} className="ml-1 shrink-0 text-gray-400" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" sideOffset={8}>
        <DropdownMenuItem asChild>
          <Link href={profileHref} className="cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        {showSettings ? (
          <DropdownMenuItem asChild>
            <Link href="/settings/company" className="cursor-pointer">
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer text-destructive focus:text-destructive"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
