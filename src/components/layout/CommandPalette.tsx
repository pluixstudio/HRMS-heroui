"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useSearchMenu } from "@/context/search-menu-context";
import { getLayoutNavForRole } from "@/components/layout/layout-nav";
import type { AppRole } from "@/types/next-auth";

export function CommandPalette() {
  const { open, setOpen } = useSearchMenu();
  const router = useRouter();
  const { data: session } = useSession();
  const role = (session?.user?.role ?? "admin") as AppRole;

  const groups = React.useMemo(() => getLayoutNavForRole(role), [role]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search pages…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {groups.map((g) => (
          <CommandGroup key={g.label} heading={g.label}>
            {g.items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={`${g.label}-${item.href}`}
                  value={`${item.label} ${g.label} ${item.href}`}
                  onSelect={() => {
                    setOpen(false);
                    router.push(item.href);
                  }}
                >
                  <Icon className="mr-2 h-4 w-4 shrink-0" aria-hidden />
                  {item.label}
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
