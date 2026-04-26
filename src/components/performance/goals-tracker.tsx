"use client";

import * as React from "react";
import { format, isPast, startOfDay } from "date-fns";
import { GoalStatus, GoalVisibility } from "@prisma/client";
import { Pencil, Plus } from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { toast } from "sonner";
import { DatePickerString } from "@/components/ui/date-picker";

function goalStatusBadge(s: GoalStatus) {
  switch (s) {
    case GoalStatus.NOT_STARTED:
      return "border-transparent bg-[#F3F4F6] text-[#6B7280]";
    case GoalStatus.IN_PROGRESS:
      return "border-transparent bg-[#E8F5E9] text-[#2E7D32]";
    case GoalStatus.COMPLETE:
      return "border-transparent bg-[#D1FAE5] text-[#065F46]";
    default:
      return "";
  }
}

function progressToStatus(p: number): GoalStatus {
  if (p <= 0) return GoalStatus.NOT_STARTED;
  if (p >= 100) return GoalStatus.COMPLETE;
  return GoalStatus.IN_PROGRESS;
}

export type GoalsTrackerProps = {
  employeeId: string;
  canEdit: boolean;
  title?: string;
};

export function GoalsTracker({
  employeeId,
  canEdit,
  title = "Goals",
}: GoalsTrackerProps) {
  const utils = trpc.useUtils();
  const { data: goals, isLoading } = trpc.performance.listGoals.useQuery(
    { employeeId },
    { enabled: !!employeeId }
  );

  const [addOpen, setAddOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [formTitle, setFormTitle] = React.useState("");
  const [formDesc, setFormDesc] = React.useState("");
  const [formDue, setFormDue] = React.useState("");
  const [formVis, setFormVis] = React.useState<GoalVisibility>(
    GoalVisibility.PRIVATE
  );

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
      setEditId(null);
      void utils.performance.listGoals.invalidate({ employeeId });
      void utils.performance.myPerformance.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  function resetForm() {
    setFormTitle("");
    setFormDesc("");
    setFormDue("");
    setFormVis(GoalVisibility.PRIVATE);
  }

  function openAdd() {
    resetForm();
    setAddOpen(true);
  }

  function openEdit(g: NonNullable<typeof goals>[number]) {
    setEditId(g.id);
    setFormTitle(g.title);
    setFormDesc(g.description ?? "");
    setFormDue(g.dueDate ? format(g.dueDate, "yyyy-MM-dd") : "");
    setFormVis(g.visibility);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-medium">{title}</h3>
        {canEdit ? (
          <Button type="button" size="sm" variant="outline" onClick={openAdd}>
            <Plus className="mr-1 size-4" aria-hidden />
            Add goal
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading goals…</p>
      ) : goals?.length ? (
        <ul className="space-y-4">
          {goals.map((g) => (
            <li
              key={g.id}
              className="rounded-xl border border-border bg-white p-5 shadow-sm dark:bg-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-medium">{g.title}</h4>
                  {g.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {g.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={cn("font-medium", goalStatusBadge(g.status))}>
                    {g.status.replace(/_/g, " ")}
                  </Badge>
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      isIconOnly
                      className="size-8"
                      aria-label="Edit goal"
                      onClick={() => openEdit(g)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <Slider
                  className="flex-1"
                  min={0}
                  max={100}
                  step={5}
                  value={[g.progress]}
                  disabled={!canEdit}
                  onValueChange={(v) => {
                    const p = v[0] ?? 0;
                    updateMut.mutate({
                      id: g.id,
                      progress: p,
                    });
                  }}
                />
                <span className="w-10 text-right text-sm font-medium tabular-nums">
                  {g.progress}%
                </span>
              </div>
              {g.dueDate ? (
                <p
                  className={cn(
                    "mt-2 text-xs",
                    isPast(startOfDay(g.dueDate)) && g.status !== GoalStatus.COMPLETE
                      ? "text-[#991B1B]"
                      : "text-muted-foreground"
                  )}
                >
                  Due {format(g.dueDate, "dd MMM yyyy")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No goals yet.</p>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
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
              <Label htmlFor="g-desc">Description</Label>
              <Textarea
                id="g-desc"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-due">Due date</Label>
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
                  <SelectItem value={GoalVisibility.PRIVATE}>Private</SelectItem>
                  <SelectItem value={GoalVisibility.MANAGER}>Manager</SelectItem>
                  <SelectItem value={GoalVisibility.TEAM}>Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={createMut.isPending}
              onClick={() => {
                if (!formTitle.trim()) {
                  toast.error("Title required");
                  return;
                }
                createMut.mutate({
                  employeeId,
                  title: formTitle.trim(),
                  description: formDesc || undefined,
                  dueDate: formDue
                    ? new Date(`${formDue}T12:00:00`)
                    : undefined,
                  visibility: formVis,
                });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editId} onOpenChange={(o) => !o && setEditId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit goal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="ge-title">Title</Label>
              <Input
                id="ge-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ge-desc">Description</Label>
              <Textarea
                id="ge-desc"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ge-due">Due date</Label>
              <DatePickerString
                id="ge-due"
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
                  <SelectItem value={GoalVisibility.PRIVATE}>Private</SelectItem>
                  <SelectItem value={GoalVisibility.MANAGER}>Manager</SelectItem>
                  <SelectItem value={GoalVisibility.TEAM}>Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={updateMut.isPending || !editId}
              onClick={() => {
                if (!editId || !formTitle.trim()) return;
                updateMut.mutate({
                  id: editId,
                  title: formTitle.trim(),
                  description: formDesc || null,
                  dueDate: formDue
                    ? new Date(`${formDue}T12:00:00`)
                    : null,
                  visibility: formVis,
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
