"use client";

import { motion } from "framer-motion";
import { Database, Sparkles } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { usePortalData } from "@/context/portal-data-context";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function SegmentedControl() {
  const { dataMode, setDataMode } = usePortalData();
  const empty = dataMode === "empty";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="group"
          aria-label="Workspace data preview"
          className="relative flex h-9 w-[136px] shrink-0 rounded-lg border border-border bg-muted/40 p-1 shadow-inner sm:w-[152px]"
        >
          <motion.div
            className="absolute inset-y-1 rounded-md bg-background shadow-sm ring-1 ring-border/60"
            layout
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            style={{
              width: "calc(50% - 4px)",
              left: empty ? 4 : "calc(50% + 0px)",
            }}
          />
          <button
            type="button"
            onClick={() => setDataMode("empty")}
            className={cn(
              "relative z-10 flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors sm:text-xs",
              empty ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            New
          </button>
          <button
            type="button"
            onClick={() => setDataMode("populated")}
            className={cn(
              "relative z-10 flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors sm:text-xs",
              !empty ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Database className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            Live
          </button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[220px] text-xs">
        <p className="font-medium">Presentation mode</p>
        <p className="mt-1 text-muted-foreground">
          New = empty tenant. Live = sample HR data everywhere.
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

export function DataModeTopbar() {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-[11px] font-medium uppercase tracking-wider text-muted-foreground lg:inline">
        Data
      </span>
      <SegmentedControl />
    </div>
  );
}

/** Compact switch for mobile drawer footer */
export function DataModeMobileRow() {
  const { dataMode, setDataMode } = usePortalData();
  const live = dataMode === "populated";

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <div>
        <Label htmlFor="data-mode-m" className="text-sm font-medium">
          Sample data
        </Label>
        <p className="text-xs text-muted-foreground">
          Turn on to demo populated lists
        </p>
      </div>
      <Switch
        id="data-mode-m"
        checked={live}
        onCheckedChange={(c) => setDataMode(c ? "populated" : "empty")}
      />
    </div>
  );
}
