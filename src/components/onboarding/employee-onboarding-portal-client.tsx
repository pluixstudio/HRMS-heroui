"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { OnboardingTaskType } from "@prisma/client";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { FileUpload } from "@/components/ui/file-upload";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type MeOutput = inferRouterOutputs<AppRouter>["onboarding"]["employeeOnboarding"]["me"];
type PortalTask = MeOutput["tasks"][number];

export function EmployeeOnboardingPortalClient() {
  const utils = trpc.useUtils();
  const { data, isLoading, error } =
    trpc.onboarding.employeeOnboarding.me.useQuery();
  const confettiFired = React.useRef(false);

  React.useEffect(() => {
    if (data?.completionPercent !== 100 || confettiFired.current) return;
    if (data.totalTasks === 0) return;
    confettiFired.current = true;
    const count = 200;
    const defaults = { origin: { y: 0.7 }, zIndex: 9999 };
    confetti({ ...defaults, particleCount: count, spread: 100 });
  }, [data?.completionPercent, data?.totalTasks]);

  const completeTask = trpc.onboarding.employeeOnboarding.completeTask.useMutation({
    onMutate: async (input) => {
      await utils.onboarding.employeeOnboarding.me.cancel();
      const prev = utils.onboarding.employeeOnboarding.me.getData();
      if (!prev) return { prev };
      const nextTasks = prev.tasks.map((t) =>
        t.id === input.employeeTaskId
          ? { ...t, status: "COMPLETE" as const, completedAt: new Date() }
          : t
      );
      const done = nextTasks.filter((t) => t.status === "COMPLETE").length;
      const pct =
        prev.totalTasks > 0
          ? Math.round((done / prev.totalTasks) * 100)
          : 0;
      utils.onboarding.employeeOnboarding.me.setData(undefined, {
        ...prev,
        tasks: nextTasks,
        completedTasks: done,
        completionPercent: pct,
      });
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) {
        utils.onboarding.employeeOnboarding.me.setData(undefined, ctx.prev);
      }
      toast.error(e.message ?? "Failed");
    },
    onSuccess: () => {
      toast.success("Task completed");
      void utils.onboarding.employeeOnboarding.me.invalidate();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-3 w-full rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-destructive">
          {error.message}
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const displayName =
    data.employee.preferredName?.trim() || data.employee.firstName;

  if (data.totalTasks === 0) {
    return (
      <Card>
        <CardContent className="space-y-3 pt-8 pb-8 text-center">
          <p className="text-lg font-medium">Welcome, {displayName}</p>
          <p className="text-sm text-muted-foreground">
            No tasks assigned yet — check back soon
          </p>
        </CardContent>
      </Card>
    );
  }

  const complete = data.completionPercent === 100;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Welcome, {displayName}! 👋
        </h1>
        <Card className="mt-4 border-primary/25 bg-primary/5 dark:border-border dark:bg-card">
          <CardContent className="flex items-start gap-4 pt-6">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 dark:bg-primary/25">
              <Calendar className="size-6 text-[#2E7D32]" aria-hidden />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Start date
              </p>
              <p className="text-lg font-semibold">
                {format(data.employee.startDate, "EEEE, d MMMM yyyy")}
              </p>
            </div>
          </CardContent>
        </Card>
        <p className="mt-4 text-sm text-muted-foreground">
          {data.companyMessage}
        </p>
      </div>

      {complete ? (
        <div
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-6 py-8 text-center"
          role="status"
        >
          <p className="text-xl font-semibold text-emerald-900 dark:text-emerald-100">
            🎉 Onboarding complete!
          </p>
          <p className="mt-2 text-sm text-emerald-800/90 dark:text-emerald-200/90">
            You&apos;re all set. Your full portal access is now active.
          </p>
          <Link
            href="/me/dashboard"
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "font-semibold mt-6 inline-flex"
            )}
          >
            Go to my dashboard
          </Link>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Overall progress</span>
          <span className="tabular-nums text-muted-foreground">
            {data.completionPercent}% · {data.completedTasks} of{" "}
            {data.totalTasks} tasks done
          </span>
        </div>
        <Progress value={data.completionPercent} className="h-3" />
      </div>

      <ul className="space-y-4">
        {data.tasks.map((task) => (
          <li key={task.id}>
            <TaskCard task={task} completeTask={completeTask} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function TaskCard({
  task,
  completeTask,
}: {
  task: PortalTask;
  completeTask: ReturnType<
    typeof trpc.onboarding.employeeOnboarding.completeTask.useMutation
  >;
}) {
  const done = task.status === "COMPLETE";
  const [formOpen, setFormOpen] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [fileUrl, setFileUrl] = React.useState("");
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);

  return (
    <Card
      className={cn(
        "transition-colors",
        done && "border-emerald-500/35 bg-emerald-500/[0.06]"
      )}
    >
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-start">
        <div className="mt-1 shrink-0">
          {done ? (
            <CheckCircle2
              className="size-6 text-[#065F46]"
              aria-hidden
            />
          ) : task.overdue ? (
            <AlertCircle
              className="size-6 text-[#991B1B]"
              aria-hidden
            />
          ) : (
            <Circle className="size-6 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h3 className="font-semibold leading-tight">{task.taskName}</h3>
            {task.description ? (
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                {task.description}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-muted-foreground">
              Due: {format(task.dueDate, "d MMM yyyy")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end sm:text-right">
          {!done ? (
            <TaskActions
              task={task}
              formOpen={formOpen}
              setFormOpen={setFormOpen}
              notes={notes}
              setNotes={setNotes}
              fileUrl={fileUrl}
              setFileUrl={setFileUrl}
              uploadFile={uploadFile}
              setUploadFile={setUploadFile}
              completeTask={completeTask}
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function TaskActions({
  task,
  formOpen,
  setFormOpen,
  notes,
  setNotes,
  fileUrl,
  setFileUrl,
  uploadFile,
  setUploadFile,
  completeTask,
}: {
  task: PortalTask;
  formOpen: boolean;
  setFormOpen: (v: boolean) => void;
  notes: string;
  setNotes: (v: string) => void;
  fileUrl: string;
  setFileUrl: (v: string) => void;
  uploadFile: File | null;
  setUploadFile: (f: File | null) => void;
  completeTask: ReturnType<
    typeof trpc.onboarding.employeeOnboarding.completeTask.useMutation
  >;
}) {
  switch (task.taskType as OnboardingTaskType) {
    case "SYSTEM":
      return (
        <Badge variant="secondary" className="w-fit font-normal">
          Handled automatically
        </Badge>
      );
    case "MANUAL":
      return (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            disabled={completeTask.isPending}
            onCheckedChange={(c) => {
              if (c === true) {
                completeTask.mutate({
                  kind: "manual",
                  employeeTaskId: task.id,
                });
              }
            }}
          />
          Mark as done
        </label>
      );
    case "FORM_FILL":
      return (
        <div className="w-full space-y-3 sm:min-w-[240px]">
          {!formOpen ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setFormOpen(true)}
            >
              Fill out form
            </Button>
          ) : (
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3 text-left">
              <div className="space-y-2">
                <Label htmlFor={`notes-${task.id}`}>Your response</Label>
                <Textarea
                  id={`notes-${task.id}`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter details…"
                  rows={4}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isDisabled={completeTask.isPending || !notes.trim()}
                  onClick={() =>
                    completeTask.mutate({
                      kind: "form",
                      employeeTaskId: task.id,
                      payload: { response: notes.trim() },
                    })
                  }
                >
                  {completeTask.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Submit"
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setFormOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      );
    case "DOC_SIGN":
      return (
        <div className="flex w-full flex-col gap-2 sm:items-end">
          {task.signUrl ? (
            <a
              href={task.signUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "primary", size: "sm" }),
                "font-semibold inline-flex items-center gap-2"
              )}
            >
              <ExternalLink className="size-4 shrink-0" />
              Sign document
            </a>
          ) : (
            <p className="text-xs text-muted-foreground">
              Signing link not configured — contact HR.
            </p>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            isDisabled={completeTask.isPending}
            onClick={() =>
              completeTask.mutate({
                kind: "doc_sign",
                employeeTaskId: task.id,
              })
            }
          >
            I&apos;ve completed signing
          </Button>
        </div>
      );
    case "FILE_UPLOAD":
      return (
        <div className="w-full max-w-sm space-y-3 text-left">
          <FileUpload
            id={`up-${task.id}`}
            label="Drop a file or browse"
            onFileChange={setUploadFile}
            value={uploadFile}
          />
          <p className="text-xs text-muted-foreground">
            Or paste a shareable file URL:
          </p>
          <Input
            placeholder="https://…"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            isDisabled={completeTask.isPending}
            onClick={() => {
              if (uploadFile) {
                const reader = new FileReader();
                reader.onload = () => {
                  const r = reader.result;
                  if (typeof r === "string") {
                    completeTask.mutate({
                      kind: "upload",
                      employeeTaskId: task.id,
                      fileUrl: r,
                    });
                  }
                };
                reader.readAsDataURL(uploadFile);
                return;
              }
              if (fileUrl.trim()) {
                completeTask.mutate({
                  kind: "upload",
                  employeeTaskId: task.id,
                  fileUrl: fileUrl.trim(),
                });
              }
            }}
          >
            {completeTask.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Submit upload"
            )}
          </Button>
        </div>
      );
    default:
      return null;
  }
}
