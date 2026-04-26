"use client";

import * as React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Copy,
  GitBranch,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  OnboardingTaskAssigneeType,
  OnboardingTaskType,
} from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { Button } from "@/components/ui/button";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { Checkbox } from "@/components/ui/checkbox";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function assigneeLabel(t: OnboardingTaskAssigneeType) {
  switch (t) {
    case "EMPLOYEE":
      return "Employee";
    case "MANAGER":
      return "Manager";
    case "HR_ADMIN":
      return "HR Admin";
    case "IT":
      return "IT";
    default:
      return t;
  }
}

function taskTypeLabel(t: OnboardingTaskType): string {
  switch (t) {
    case "FORM_FILL":
      return "Form to complete";
    case "DOC_SIGN":
      return "Document signature";
    case "FILE_UPLOAD":
      return "File upload";
    case "MANUAL":
      return "Manual task";
    case "SYSTEM":
      return "System task";
    default:
      return String(t).replace(/_/g, " ");
  }
}

const ASSIGNEE_OPTIONS = Object.values(OnboardingTaskAssigneeType);
const TASK_TYPES = Object.values(OnboardingTaskType);

export function OnboardingWorkflowSettingsClient() {
  const utils = trpc.useUtils();
  const { data: workflows, isLoading } = trpc.onboarding.workflows.list.useQuery();
  const { data: departments } = trpc.departments.list.useQuery();

  const [wfSearch, setWfSearch] = React.useState("");
  const [wfDeptFilter, setWfDeptFilter] = React.useState<string>("all");
  const [wfActiveFilter, setWfActiveFilter] = React.useState<
    "all" | "active" | "inactive"
  >("all");

  const filteredWorkflows = React.useMemo(() => {
    const list = workflows ?? [];
    const q = wfSearch.trim().toLowerCase();
    return list.filter((w) => {
      if (q && !w.name.toLowerCase().includes(q)) return false;
      if (wfDeptFilter !== "all") {
        if (wfDeptFilter === "__none__" && w.departmentId != null) return false;
        if (wfDeptFilter !== "__none__" && w.departmentId !== wfDeptFilter)
          return false;
      }
      if (wfActiveFilter === "active" && !w.active) return false;
      if (wfActiveFilter === "inactive" && w.active) return false;
      return true;
    });
  }, [workflows, wfSearch, wfDeptFilter, wfActiveFilter]);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingWorkflowId, setEditingWorkflowId] = React.useState<string | null>(
    null
  );

  const wfDetail = trpc.onboarding.workflows.byId.useQuery(
    { id: editingWorkflowId! },
    { enabled: !!editingWorkflowId && dialogOpen }
  );

  const [wfName, setWfName] = React.useState("");
  const [wfDept, setWfDept] = React.useState<string>("__all__");
  const [wfDefault, setWfDefault] = React.useState(false);
  const [wfActive, setWfActive] = React.useState(true);

  const [orderedTasks, setOrderedTasks] = React.useState<
    NonNullable<typeof wfDetail.data>["tasks"]
  >([]);

  React.useEffect(() => {
    if (wfDetail.data?.tasks) setOrderedTasks(wfDetail.data.tasks);
  }, [wfDetail.data?.tasks]);

  const [showTaskForm, setShowTaskForm] = React.useState(false);
  const [editingTaskId, setEditingTaskId] = React.useState<string | null>(null);
  const [tName, setTName] = React.useState("");
  const [tDesc, setTDesc] = React.useState("");
  const [tAssignee, setTAssignee] = React.useState<OnboardingTaskAssigneeType>(
    OnboardingTaskAssigneeType.EMPLOYEE
  );
  const [tOffset, setTOffset] = React.useState(0);
  const [tType, setTType] = React.useState<OnboardingTaskType>(
    OnboardingTaskType.MANUAL
  );
  const [tRequired, setTRequired] = React.useState(true);
  const [tReminder, setTReminder] = React.useState(0);
  const [tSignUrl, setTSignUrl] = React.useState("");

  const createWf = trpc.onboarding.workflows.create.useMutation({
    onSuccess: (w) => {
      toast.success("Workflow created");
      void utils.onboarding.workflows.list.invalidate();
      setEditingWorkflowId(w.id);
      setWfName(w.name);
      setWfDept(w.departmentId ?? "__all__");
      setWfDefault(w.isDefault);
      setWfActive(w.active);
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const updateWf = trpc.onboarding.workflows.update.useMutation({
    onSuccess: (_d, v) => {
      void utils.onboarding.workflows.list.invalidate();
      if (v.id) void utils.onboarding.workflows.byId.invalidate({ id: v.id });
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const deleteWf = trpc.onboarding.workflows.delete.useMutation({
    onSuccess: () => {
      toast.success("Workflow deleted");
      void utils.onboarding.workflows.list.invalidate();
      setDialogOpen(false);
      setEditingWorkflowId(null);
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const duplicateWf = trpc.onboarding.workflows.duplicate.useMutation({
    onSuccess: () => {
      toast.success("Workflow duplicated");
      void utils.onboarding.workflows.list.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const createTask = trpc.onboarding.tasks.create.useMutation({
    onSuccess: () => {
      toast.success("Task saved");
      resetTaskForm();
      void wfDetail.refetch();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const updateTask = trpc.onboarding.tasks.update.useMutation({
    onSuccess: () => {
      toast.success("Task updated");
      resetTaskForm();
      void wfDetail.refetch();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const deleteTask = trpc.onboarding.tasks.delete.useMutation({
    onSuccess: () => void wfDetail.refetch(),
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const reorderTasks = trpc.onboarding.tasks.reorder.useMutation({
    onError: (e) => {
      toast.error(e.message ?? "Reorder failed");
      void wfDetail.refetch();
    },
  });

  function resetTaskForm() {
    setShowTaskForm(false);
    setEditingTaskId(null);
    setTName("");
    setTDesc("");
    setTAssignee(OnboardingTaskAssigneeType.EMPLOYEE);
    setTOffset(0);
    setTType(OnboardingTaskType.MANUAL);
    setTRequired(true);
    setTReminder(0);
    setTSignUrl("");
  }

  function openCreateWorkflow() {
    setEditingWorkflowId(null);
    setWfName("");
    setWfDept("__all__");
    setWfDefault(false);
    setWfActive(true);
    setOrderedTasks([]);
    resetTaskForm();
    setDialogOpen(true);
  }

  function openEditWorkflow(id: string) {
    const w = workflows?.find((x) => x.id === id);
    if (!w) return;
    setEditingWorkflowId(id);
    setWfName(w.name);
    setWfDept(w.departmentId ?? "__all__");
    setWfDefault(w.isDefault);
    setWfActive(w.active);
    resetTaskForm();
    setDialogOpen(true);
  }

  function saveWorkflowMeta() {
    const dept = wfDept === "__all__" ? null : wfDept;
    if (editingWorkflowId) {
      updateWf.mutate(
        {
          id: editingWorkflowId,
          name: wfName.trim(),
          departmentId: dept,
          isDefault: wfDefault,
          active: wfActive,
        },
        {
          onSuccess: () => toast.success("Workflow saved"),
        }
      );
    } else {
      if (!wfName.trim()) {
        toast.error("Workflow name is required");
        return;
      }
      createWf.mutate({
        name: wfName.trim(),
        departmentId: dept,
        isDefault: wfDefault,
        active: wfActive,
      });
    }
  }

  function openAddTask() {
    if (!editingWorkflowId) {
      toast.error("Save the workflow first");
      return;
    }
    setEditingTaskId(null);
    setTName("");
    setTDesc("");
    setTAssignee(OnboardingTaskAssigneeType.EMPLOYEE);
    setTOffset(0);
    setTType(OnboardingTaskType.MANUAL);
    setTRequired(true);
    setTReminder(0);
    setTSignUrl("");
    setShowTaskForm(true);
  }

  function openEditTaskRow(task: (typeof orderedTasks)[number]) {
    setEditingTaskId(task.id);
    const meta = task.meta as { signUrl?: string } | null;
    setTName(task.taskName);
    setTDesc(task.description ?? "");
    setTAssignee(task.assigneeType);
    setTOffset(task.dueDayOffset);
    setTType(task.taskType);
    setTRequired(task.required);
    setTReminder(task.reminderDays);
    setTSignUrl(meta?.signUrl ?? "");
    setShowTaskForm(true);
  }

  function submitTaskForm() {
    if (!editingWorkflowId || !tName.trim()) {
      toast.error("Task name is required");
      return;
    }
    const meta =
      tSignUrl.trim() ? { signUrl: tSignUrl.trim() } : null;
    const data = {
      taskName: tName.trim(),
      description: tDesc.trim() || null,
      assigneeType: tAssignee,
      dueDayOffset: tOffset,
      taskType: tType,
      required: tRequired,
      reminderDays: tReminder,
      meta,
    };
    if (editingTaskId) {
      updateTask.mutate({ id: editingTaskId, data });
    } else {
      createTask.mutate({ workflowId: editingWorkflowId, data });
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: DragEndEvent) {
    if (!editingWorkflowId) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = orderedTasks.findIndex((t) => t.id === active.id);
    const newIndex = orderedTasks.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(orderedTasks, oldIndex, newIndex);
    setOrderedTasks(next);
    reorderTasks.mutate({
      workflowId: editingWorkflowId,
      orderedTaskIds: next.map((t) => t.id),
    });
  }

  function toggleActive(w: NonNullable<typeof workflows>[number], active: boolean) {
    updateWf.mutate({ id: w.id, active });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding workflows"
        description="Build task checklists for new hires."
        actions={
          <Button
            type="button"
            variant="primary"
            className="h-9 whitespace-nowrap px-4 text-sm"
            onClick={openCreateWorkflow}
          >
            <Plus className="mr-2 size-4" />
            Create workflow
          </Button>
        }
      />

      <PageToolbar>
        <SearchInput
          placeholder="Search workflows…"
          value={wfSearch}
          onChange={(e) => setWfSearch(e.target.value)}
          aria-label="Search workflows"
        />
        <FilterDropdown
          value={wfActiveFilter}
          onValueChange={(v) =>
            setWfActiveFilter(v as "all" | "active" | "inactive")
          }
          placeholder="Status"
          aria-label="Workflow status"
        >
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="active">Active</SelectItem>
          <SelectItem value="inactive">Inactive</SelectItem>
        </FilterDropdown>
        <FilterDropdown
          value={wfDeptFilter}
          onValueChange={setWfDeptFilter}
          placeholder="Department"
          aria-label="Department scope"
        >
          <SelectItem value="all">All scopes</SelectItem>
          <SelectItem value="__none__">All departments</SelectItem>
          {(departments ?? []).map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </FilterDropdown>
      </PageToolbar>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : !workflows?.length ? (
        <EmptyState
          icon={GitBranch}
          title="No workflows yet"
          description="Create one to auto-assign tasks to new hires."
          actionLabel="Create workflow"
          onAction={openCreateWorkflow}
        />
      ) : !filteredWorkflows.length ? (
        <p className="text-sm text-muted-foreground">
          No workflows match these filters.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkflows.map((w) => (
            <li
              key={w.id}
              className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold leading-tight">{w.name}</h2>
                {w.isDefault ? (
                  <Badge className="shrink-0 border-transparent bg-[#D1FAE5] text-[#065F46]">
                    Default
                  </Badge>
                ) : null}
              </div>
              <div className="mt-2">
                {w.department ? (
                  <Badge variant="secondary" className="font-normal">
                    {w.department.name}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="font-normal">
                    All departments
                  </Badge>
                )}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {w._count.tasks} task{w._count.tasks === 1 ? "" : "s"}
              </p>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={w.active}
                    onCheckedChange={(c) => toggleActive(w, c)}
                    aria-label="Active"
                  />
                  <span className="text-xs text-muted-foreground">
                    {w.active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEditWorkflow(w.id)}
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isDisabled={duplicateWf.isPending}
                  onClick={() => duplicateWf.mutate({ id: w.id })}
                >
                  <Copy className="mr-1 size-3.5" />
                  Duplicate
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  isDisabled={deleteWf.isPending}
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      window.confirm("Delete this workflow?")
                    ) {
                      deleteWf.mutate({ id: w.id });
                    }
                  }}
                >
                  <Trash2 className="mr-1 size-3.5" />
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) {
            setEditingWorkflowId(null);
            resetTaskForm();
          }
        }}
      >
        <DialogContent className="flex max-h-[90vh] max-w-xl flex-col overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-border px-6 py-4">
            <DialogTitle className="text-lg font-semibold text-gray-900">
              {editingWorkflowId ? "Edit workflow" : "Create workflow"}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[calc(90vh-5rem)] px-6 py-4">
            <div className="space-y-4 pr-3">
              <div className="space-y-2">
                <Label htmlFor="wf-name">Workflow name</Label>
                <Input
                  id="wf-name"
                  value={wfName}
                  onChange={(e) => setWfName(e.target.value)}
                  placeholder="e.g. Engineering hire"
                />
              </div>
              <div className="space-y-2">
                <Label>Department (optional)</Label>
                <Select value={wfDept} onValueChange={setWfDept}>
                  <SelectTrigger>
                    <SelectValue placeholder="All departments" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All departments</SelectItem>
                    {departments?.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="wf-def"
                    checked={wfDefault}
                    onCheckedChange={(c) => setWfDefault(c === true)}
                  />
                  <Label htmlFor="wf-def" className="font-normal">
                    Default workflow (only one can be default)
                  </Label>
                </div>
                <p className="ml-6 text-xs text-gray-500">
                  Assigned automatically when no department match is found.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="wf-act"
                  checked={wfActive}
                  onCheckedChange={(c) => setWfActive(c === true)}
                />
                <Label htmlFor="wf-act" className="font-normal">
                  Active
                </Label>
              </div>
              {editingWorkflowId ? (
                <div className="space-y-4 border-t border-border pt-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Tasks</h3>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={openAddTask}
                    >
                      <Plus className="mr-1 size-4" />
                      Add task
                    </Button>
                  </div>

                  {wfDetail.isLoading ? (
                    <Skeleton className="h-32 w-full" />
                  ) : orderedTasks.length === 0 && !showTaskForm ? (
                    <p className="text-sm text-muted-foreground">
                      No tasks yet — add your first task
                    </p>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={orderedTasks.map((t) => t.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <ul className="space-y-2">
                          {orderedTasks.map((t) => (
                            <SortableTaskRow
                              key={t.id}
                              task={t}
                              onEdit={() => openEditTaskRow(t)}
                              onDelete={() => {
                                if (
                                  window.confirm(
                                    "Remove this task from the template?"
                                  )
                                ) {
                                  deleteTask.mutate({ id: t.id });
                                }
                              }}
                            />
                          ))}
                        </ul>
                      </SortableContext>
                    </DndContext>
                  )}

                  {showTaskForm ? (
                    <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
                      <h4 className="text-sm font-medium">
                        {editingTaskId ? "Edit task" : "New task"}
                      </h4>
                      <div className="space-y-2">
                        <Label htmlFor="wf-task-name">Task name</Label>
                        <Input
                          id="wf-task-name"
                          value={tName}
                          onChange={(e) => setTName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Description (optional)</Label>
                        <Textarea
                          value={tDesc}
                          onChange={(e) => setTDesc(e.target.value)}
                          rows={2}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Assignee type</Label>
                        <div className="flex flex-col gap-2">
                          {ASSIGNEE_OPTIONS.map((v) => (
                            <label
                              key={v}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <input
                                type="radio"
                                name="assignee"
                                checked={tAssignee === v}
                                onChange={() => setTAssignee(v)}
                                className="size-4 accent-[#2E7D32]"
                              />
                              {assigneeLabel(v)}
                            </label>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="space-y-2">
                          <Label>Due day offset</Label>
                          <Input
                            type="number"
                            className="w-24"
                            value={tOffset}
                            onChange={(e) =>
                              setTOffset(parseInt(e.target.value, 10) || 0)
                            }
                          />
                        </div>
                        <p className="pb-2 text-xs text-muted-foreground">
                          days after start date
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label>Task type</Label>
                        <Select
                          value={tType}
                          onValueChange={(v) =>
                            setTType(v as OnboardingTaskType)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_TYPES.map((v) => (
                              <SelectItem key={v} value={v}>
                                {taskTypeLabel(v)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="t-req"
                          checked={tRequired}
                          onCheckedChange={(c) => setTRequired(c === true)}
                        />
                        <Label htmlFor="t-req" className="font-normal">
                          Required
                        </Label>
                      </div>
                      <div className="space-y-2">
                        <Label>Reminder days (0 = no reminder)</Label>
                        <Input
                          type="number"
                          min={0}
                          className="w-28"
                          value={tReminder}
                          onChange={(e) =>
                            setTReminder(parseInt(e.target.value, 10) || 0)
                          }
                        />
                      </div>
                      {tType === OnboardingTaskType.DOC_SIGN ? (
                        <div className="space-y-2">
                          <Label>Sign URL (DocuSign / placeholder)</Label>
                          <Input
                            value={tSignUrl}
                            onChange={(e) => setTSignUrl(e.target.value)}
                            placeholder="https://…"
                          />
                        </div>
                      ) : null}
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          isDisabled={
                            createTask.isPending || updateTask.isPending
                          }
                          onClick={submitTaskForm}
                        >
                          Save task
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={resetTaskForm}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </ScrollArea>
          <DialogFooter className="flex flex-wrap gap-3 border-t border-border px-6 py-4 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-9 bg-green-600 hover:bg-green-700"
              isDisabled={createWf.isPending || updateWf.isPending}
              onClick={saveWorkflowMeta}
            >
              {editingWorkflowId ? "Save workflow details" : "Create workflow"}
            </Button>
            {editingWorkflowId ? (
              <Button
                type="button"
                variant="danger"
                className="h-9"
                isDisabled={deleteWf.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete this workflow? Fails if employees are assigned."
                    )
                  ) {
                    deleteWf.mutate({ id: editingWorkflowId });
                  }
                }}
              >
                Delete workflow
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SortableTaskRow({
  task,
  onEdit,
  onDelete,
}: {
  task: {
    id: string;
    taskName: string;
    taskType: OnboardingTaskType;
    assigneeType: OnboardingTaskAssigneeType;
    dueDayOffset: number;
    required: boolean;
  };
  onEdit: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li ref={setNodeRef} style={style}>
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3",
          isDragging && "opacity-60 shadow-md"
        )}
      >
        <button
          type="button"
          className="touch-none text-muted-foreground hover:text-foreground"
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{task.taskName}</span>
            {!task.required ? (
              <span className="text-xs text-muted-foreground">optional</span>
            ) : (
              <span className="text-destructive" aria-hidden>
                *
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge variant="outline" className="text-[10px] font-normal">
              {assigneeLabel(task.assigneeType)}
            </Badge>
            <Badge variant="secondary" className="text-[10px] font-normal">
              {taskTypeLabel(task.taskType)}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Due day +{task.dueDayOffset}
            </span>
          </div>
        </div>
        <Button type="button" variant="ghost" isIconOnly onClick={onEdit}>
          <Pencil className="size-4" />
        </Button>
        <Button type="button" variant="ghost" isIconOnly onClick={onDelete}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </div>
    </li>
  );
}
