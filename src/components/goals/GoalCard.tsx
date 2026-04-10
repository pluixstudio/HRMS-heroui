"use client";

import * as React from "react";
import { format, isPast, startOfDay } from "date-fns";
import confetti from "canvas-confetti";
import type { GoalStatus, GoalVisibility } from "@prisma/client";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type GoalCardGoal = {
  id: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  progress: number;
  status: GoalStatus;
  visibility: GoalVisibility;
};

function statusBadgeClass(s: GoalStatus) {
  switch (s) {
    case "NOT_STARTED":
      return "border-transparent bg-[#F3F4F6] text-[#6B7280]";
    case "IN_PROGRESS":
      return "border-transparent bg-[#DBEAFE] text-[#1E40AF]";
    case "COMPLETE":
      return "border-transparent bg-[#D1FAE5] text-[#065F46]";
    default:
      return "";
  }
}

function visibilityLabel(v: GoalVisibility) {
  switch (v) {
    case "PRIVATE":
      return "Private";
    case "MANAGER":
      return "Manager";
    case "TEAM":
      return "Team";
    default:
      return v;
  }
}

type GoalCardProps = {
  goal: GoalCardGoal;
  canEdit: boolean;
  onProgressCommit: (id: string, progress: number) => void;
  onEdit: (goal: GoalCardGoal) => void;
  onDelete: (id: string) => void;
};

export function GoalCard({
  goal,
  canEdit,
  onProgressCommit,
  onEdit,
  onDelete,
}: GoalCardProps) {
  const [localProgress, setLocalProgress] = React.useState(goal.progress);
  React.useEffect(() => {
    setLocalProgress(goal.progress);
  }, [goal.progress]);

  const debounced = useDebounce(localProgress, 500);
  React.useEffect(() => {
    if (debounced === goal.progress) return;
    onProgressCommit(goal.id, debounced);
    if (debounced === 100 && goal.progress < 100) {
      void confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    }
  }, [debounced, goal.id, goal.progress, onProgressCommit]);

  const overdue =
    goal.dueDate && isPast(startOfDay(goal.dueDate)) && goal.status !== "COMPLETE";

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-medium text-foreground">{goal.title}</h4>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className={cn("font-medium", statusBadgeClass(goal.status))}>
            {goal.status.replace(/_/g, " ")}
          </Badge>
          {canEdit ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Goal actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(goal)}>
                  <Pencil className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => onDelete(goal.id)}
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>
      {goal.description ? (
        <p className="mt-2 line-clamp-2 text-sm text-[#6B7280]">
          {goal.description}
        </p>
      ) : null}
      <div className="mt-4 flex items-center gap-3">
        <Slider
          value={[localProgress]}
          min={0}
          max={100}
          step={5}
          disabled={!canEdit}
          onValueChange={(v) => setLocalProgress(v[0] ?? 0)}
          className="flex-1"
          aria-label="Goal progress"
        />
        <span className="w-10 text-right text-sm font-medium tabular-nums">
          {localProgress}%
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline" className="font-normal">
          {visibilityLabel(goal.visibility)}
        </Badge>
        {goal.dueDate ? (
          <span className={cn(overdue && "font-medium text-red-600")}>
            Due {format(goal.dueDate, "d MMM yyyy")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
