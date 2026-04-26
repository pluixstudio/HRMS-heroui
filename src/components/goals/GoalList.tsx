"use client";

import * as React from "react";
import { Target } from "lucide-react";
import type { GoalStatus, GoalVisibility } from "@prisma/client";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { GoalCard, type GoalCardGoal } from "@/components/goals/GoalCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { DatePickerString } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

type GoalRow = inferRouterOutputs<AppRouter>["performance"]["listGoals"][number];

type Tab = "all" | "in_progress" | "complete";
type SortKey = "due" | "updated";

export type GoalListProps = {
  employeeId: string;
  canEdit: boolean;
  title?: string;
};

export function GoalList({
  employeeId,
  canEdit,
  title = "Goals",
}: GoalListProps) {
  const utils = trpc.useUtils();
  const [tab, setTab] = React.useState<Tab>("all");
  const [sort, setSort] = React.useState<SortKey>("due");

  const { data: goals, isLoading } = trpc.performance.listGoals.useQuery({
    employeeId,
    status: tab === "complete" ? "COMPLETE" : undefined,
  });

  const sorted = React.useMemo(() => {
    let g = [...(goals ?? [])];
    if (tab === "in_progress") {
      g = g.filter(
        (x) => x.status === "IN_PROGRESS" || x.status === "NOT_STARTED"
      );
    }
    if (sort === "due") {
      g.sort((a, b) => {
        const ad = a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bd = b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return ad - bd;
      });
    } else {
      g.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    }
    return g;
  }, [goals, sort, tab]);

  const [addOpen, setAddOpen] = React.useState(false);
  const [editGoal, setEditGoal] = React.useState<GoalRow | null>(null);
  const [formTitle, setFormTitle] = React.useState("");
  const [formDesc, setFormDesc] = React.useState("");
  const [formDue, setFormDue] = React.useState("");
  const [formVis, setFormVis] = React.useState<GoalVisibility>("PRIVATE");
  const [formProgress, setFormProgress] = React.useState(0);

  const createMut = trpc.performance.createGoal.useMutation({
    onSuccess: () => {
      toast.success("Goal created");
      setAddOpen(false);
      resetForm();
      void utils.performance.listGoals.invalidate({ employeeId });
      void utils.performance.myPerformance.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const updateMut = trpc.performance.updateGoal.useMutation({
    onSuccess: () => {
      toast.success("Goal updated");
      setEditGoal(null);
      void utils.performance.listGoals.invalidate({ employeeId });
      void utils.performance.myPerformance.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const deleteMut = trpc.performance.deleteGoal.useMutation({
    onSuccess: () => {
      toast.success("Goal deleted");
      void utils.performance.listGoals.invalidate({ employeeId });
      void utils.performance.myPerformance.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  function resetForm() {
    setFormTitle("");
    setFormDesc("");
    setFormDue("");
    setFormVis("PRIVATE");
    setFormProgress(0);
  }

  function openAdd() {
    resetForm();
    setAddOpen(true);
  }

  function openEdit(g: GoalRow) {
    setEditGoal(g);
    setFormTitle(g.title);
    setFormDesc(g.description ?? "");
    setFormDue(g.dueDate ? format(g.dueDate, "yyyy-MM-dd") : "");
    setFormVis(g.visibility);
    setFormProgress(g.progress);
  }

  function toCardGoal(g: GoalRow): GoalCardGoal {
    return {
      id: g.id,
      title: g.title,
      description: g.description,
      dueDate: g.dueDate,
      progress: g.progress,
      status: g.status,
      visibility: g.visibility,
    };
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        {canEdit ? (
          <Button type="button" size="sm" className="shrink-0" onClick={openAdd}>
            Add goal
          </Button>
        ) : null}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["in_progress", "In progress"],
              ["complete", "Complete"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                tab === k
                  ? "bg-green-50 font-medium text-green-700"
                  : "text-gray-600 hover:bg-gray-100"
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger id="goal-sort" className="h-8 w-40 text-sm">
            <SelectValue placeholder="Sort: Due date" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="due">Sort: Due date</SelectItem>
            <SelectItem value="updated">Sort: Recently updated</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          description="Set targets and track progress over time."
        >
          {canEdit ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 px-4 text-sm"
              onClick={openAdd}
            >
              Add your first goal
            </Button>
          ) : null}
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sorted.map((g) => (
            <GoalCard
              key={g.id}
              goal={toCardGoal(g)}
              canEdit={canEdit}
              onProgressCommit={(id, progress) => {
                updateMut.mutate({ id, progress });
              }}
              onEdit={(cg) => {
                const row = sorted.find((x) => x.id === cg.id);
                if (row) openEdit(row);
              }}
              onDelete={(id) => deleteMut.mutate({ id })}
            />
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add goal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="g-title">Title</Label>
              <Input
                id="g-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-desc">Description (optional)</Label>
              <Textarea
                id="g-desc"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-due">Due date (optional)</Label>
              <DatePickerString
                id="g-due"
                placeholder="Due date"
                value={formDue}
                onChange={setFormDue}
              />
            </div>
            <div className="space-y-2">
              <Label>Visibility</Label>
              <Select
                value={formVis}
                onValueChange={(v) => setFormVis(v as GoalVisibility)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRIVATE">Private</SelectItem>
                  <SelectItem value="MANAGER">Visible to manager</SelectItem>
                  <SelectItem value="TEAM">Visible to team</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Starting progress: {formProgress}%</Label>
              <Slider
                value={[formProgress]}
                min={0}
                max={100}
                step={5}
                onValueChange={(v) => setFormProgress(v[0] ?? 0)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={!formTitle.trim() || createMut.isPending}
              onClick={() => {
                createMut.mutate({
                  employeeId,
                  title: formTitle.trim(),
                  description: formDesc.trim() || undefined,
                  dueDate: formDue ? new Date(`${formDue}T12:00:00`) : undefined,
                  visibility: formVis,
                  progress: formProgress,
                });
              }}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editGoal} onOpenChange={(o) => !o && setEditGoal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit goal</DialogTitle>
          </DialogHeader>
          {editGoal ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="g-edit-due">Due date</Label>
                <DatePickerString
                  id="g-edit-due"
                  placeholder="Due date"
                  value={formDue}
                  onChange={setFormDue}
                />
              </div>
              <div className="space-y-2">
                <Label>Visibility</Label>
                <Select
                  value={formVis}
                  onValueChange={(v) => setFormVis(v as GoalVisibility)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PRIVATE">Private</SelectItem>
                    <SelectItem value="MANAGER">Manager</SelectItem>
                    <SelectItem value="TEAM">Team</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditGoal(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={!formTitle.trim() || !editGoal || updateMut.isPending}
              onClick={() => {
                if (!editGoal) return;
                updateMut.mutate({
                  id: editGoal.id,
                  title: formTitle.trim(),
                  description: formDesc.trim() || null,
                  dueDate: formDue ? new Date(`${formDue}T12:00:00`) : null,
                  visibility: formVis,
                  progress: formProgress,
                });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
