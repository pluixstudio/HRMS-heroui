"use client";

import { format } from "date-fns";
import { ListChecks } from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

export function EmployeeOnboardingTab({ employeeId }: { employeeId: string }) {
  const utils = trpc.useUtils();
  const { data, isLoading, isError, error } =
    trpc.onboarding.getEmployeeOnboarding.useQuery(
      { employeeId },
      { enabled: Boolean(employeeId) }
    );
  const { data: workflows = [] } = trpc.onboarding.getWorkflows.useQuery(
    undefined,
    { enabled: Boolean(employeeId) }
  );

  const assignMut = trpc.onboarding.assignWorkflow.useMutation({
    onSuccess: async () => {
      toast.success("Onboarding workflow updated");
      await utils.onboarding.getEmployeeOnboarding.invalidate({ employeeId });
    },
    onError: (e) => toast.error(e.message ?? "Could not assign workflow"),
  });

  const completeMut = trpc.onboarding.completeTask.useMutation({
    onSuccess: async () => {
      await utils.onboarding.getEmployeeOnboarding.invalidate({ employeeId });
    },
    onError: (e) => toast.error(e.message ?? "Could not update task"),
  });

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {error.message}
      </p>
    );
  }

  if (!data) {
    return null;
  }

  if (!data.assigned) {
    return (
      <EmptyState
        icon={ListChecks}
        title="No onboarding workflow"
        description={
          workflows.length === 0
            ? "Create an active workflow under Admin → Onboarding to assign one here."
            : "Assign a workflow to track this employee’s onboarding tasks."
        }
        action={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                isDisabled={assignMut.isPending || workflows.length === 0}
              >
                Assign onboarding workflow
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
              {workflows.map((w) => (
                <DropdownMenuItem
                  key={w.id}
                  onSelect={() =>
                    void assignMut.mutateAsync({
                      employeeId,
                      workflowId: w.id,
                    })
                  }
                >
                  {w.name}
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({w._count.tasks} tasks)
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium text-foreground">
            {data.workflow?.name ?? "Onboarding checklist"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.completedCount} of {data.totalCount} tasks complete
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isDisabled={assignMut.isPending || workflows.length === 0}
            >
              Change workflow
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
            {workflows.map((w) => (
              <DropdownMenuItem
                key={w.id}
                onSelect={() =>
                  void assignMut.mutateAsync({
                    employeeId,
                    workflowId: w.id,
                  })
                }
              >
                {w.name}
                <span className="ml-1 text-xs text-muted-foreground">
                  ({w._count.tasks} tasks)
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Progress value={data.progressPercent} />

      <ul className="space-y-3">
        {data.tasks.map((t) => {
          const done = t.status === "COMPLETE";
          return (
            <li
              key={t.id}
              className="flex gap-3 rounded-xl border border-border bg-card p-4 shadow-sm"
            >
              <Checkbox
                id={`onb-${t.id}`}
                checked={done}
                disabled={done || completeMut.isPending}
                onCheckedChange={(c) => {
                  if (c === true) {
                    completeMut.mutate({ taskId: t.id });
                  }
                }}
                aria-label={`Mark ${t.taskName} complete`}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <label
                  htmlFor={`onb-${t.id}`}
                  className="block cursor-pointer font-medium text-foreground"
                >
                  {t.taskName}
                </label>
                {t.description ? (
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {t.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>Due {format(t.dueDate, "PPP")}</span>
                  <span
                    className={
                      done
                        ? "text-green-600"
                        : t.overdue
                          ? "text-destructive"
                          : ""
                    }
                  >
                    {done ? "Complete" : t.overdue ? "Overdue" : "Pending"}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
