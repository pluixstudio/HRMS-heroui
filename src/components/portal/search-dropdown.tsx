"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, FileText, Users, Briefcase, LayoutDashboard } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn, formControlIconSvg } from "@/lib/utils";
import {
  buildSearchIndex,
  filterSearchResults,
  type SearchResultItem,
  type SearchResultType,
} from "@/lib/search-index";
import { useSearchMenu } from "@/context/search-menu-context";

const TYPE_LABEL: Record<SearchResultType, string> = {
  page: "Page",
  employee: "Employee",
  job: "Job",
  document: "Document",
};

const TYPE_ICON: Record<SearchResultType, typeof LayoutDashboard> = {
  page: LayoutDashboard,
  employee: Users,
  job: Briefcase,
  document: FileText,
};

export function SearchDropdown() {
  const { open, setOpen } = useSearchMenu();
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const index = React.useMemo(() => buildSearchIndex(), []);

  const filters = React.useMemo(
    () => ({
      types: new Set<SearchResultType>(["page", "employee", "job", "document"]),
      department: "all",
    }),
    []
  );

  const results = React.useMemo(
    () => filterSearchResults(query, index, filters).slice(0, 8),
    [query, index, filters]
  );

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  function goToFullSearch() {
    const q = query.trim();
    setOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  function selectItem(item: SearchResultItem) {
    router.push(item.href);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-full min-w-0 max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 text-left text-sm text-muted-foreground shadow-sm transition-colors",
            "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-xl lg:max-w-2xl"
          )}
          aria-label="Open search"
        >
          <Search className="h-4 w-4 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate">Search people, jobs, pages…</span>
          <kbd className="hidden shrink-0 items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex">
            <span className="text-xs">⌘</span>K
          </kbd>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(calc(100vw-1.5rem),36rem)] p-0 shadow-xl"
        align="start"
        sideOffset={8}
        alignOffset={-4}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="border-b border-border p-3">
          <div className={cn("relative", formControlIconSvg)}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="h-11 border-0 bg-muted/50 pl-10 pr-4 shadow-none focus-visible:ring-1"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  goToFullSearch();
                }
              }}
            />
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Quick results below · Enter or &quot;All results&quot; opens the full search page with filters.
          </p>
        </div>
        <ScrollArea className="max-h-[min(60vh,22rem)]">
          <ul className="p-2">
            {results.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                {query.trim() ? "No matches — try full search with filters." : "Type to search or view all."}
              </li>
            ) : (
              results.map((item) => {
                const Icon = TYPE_ICON[item.type];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectItem(item)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-tight">{item.title}</span>
                        {item.subtitle && (
                          <span className="line-clamp-1 text-xs text-muted-foreground">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {TYPE_LABEL[item.type]}
                      </Badge>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </ScrollArea>
        <div className="border-t border-border bg-muted/30 p-2">
          <Button
            variant="secondary"
            className="h-10 w-full justify-between gap-2 font-normal"
            onClick={goToFullSearch}
          >
            <span>All results & filters</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
