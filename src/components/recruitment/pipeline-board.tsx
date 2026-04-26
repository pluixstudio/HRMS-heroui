"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { formatDistanceToNow } from "date-fns";
import {
  Eye,
  Mail,
  Star,
  XCircle,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import type { PipelineStage } from "@prisma/client";
import { useRejectApplication } from "@/hooks/useApplications";
import { useJobsForPipeline, usePipelineByJob } from "@/hooks/usePipeline";
import { PIPELINE_STAGES, pipelineStageLabel } from "@/lib/recruitment-format";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type PipelineApp =
  RouterOutputs["recruitment"]["pipelineByJob"]["applications"][number];
type PipelineCardApp = PipelineApp & { onReject?: () => void };

function parseTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}

function nameHue(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = name.charCodeAt(i) + ((h << 5) - h);
  }
  return Math.abs(h) % 360;
}

function SortablePipelineCard({
  app,
  disabled,
  onRatingChange,
}: {
  app: PipelineCardApp;
  disabled?: boolean;
  onRatingChange: (applicationId: string, rating: number | null) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: app.id,
    data: { type: "application", application: app },
    disabled,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const c = app.candidate;
  const fullName = `${c.firstName} ${c.lastName}`;
  const initials = `${c.firstName[0] ?? ""}${c.lastName[0] ?? ""}`.toUpperCase();
  const tags = parseTags(app.tags);
  const hue = nameHue(fullName);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-sm transition-[opacity,transform]",
        isDragging && "z-50 cursor-grabbing opacity-50 ring-2 ring-[#4CAF50]/30 rotate-1",
        !isDragging && "cursor-grab active:cursor-grabbing"
      )}
      {...attributes}
      {...listeners}
    >
      <div className="flex items-start gap-2">
        <Avatar className="size-9 shrink-0 border border-[#E2E8F0]">
          <AvatarFallback
            className="text-xs font-medium"
            style={{
              backgroundColor: `hsl(${hue} 55% 90%)`,
              color: `hsl(${hue} 45% 28%)`,
            }}
          >
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-[#111827]">{fullName}</p>
          <p className="text-xs text-[#6B7280]">
            {formatDistanceToNow(app.appliedAt, { addSuffix: true })}
          </p>
          <div
            className="mt-1.5 flex items-center gap-0.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                className="rounded p-0.5 text-amber-500 transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF50]/40"
                aria-label={`Rate ${n} of 5`}
                onClick={() =>
                  onRatingChange(
                    app.id,
                    app.rating === n ? null : n
                  )
                }
              >
                <Star
                  className={cn(
                    "size-3.5",
                    app.rating != null && n <= app.rating
                      ? "fill-current"
                      : "text-gray-200"
                  )}
                  aria-hidden
                />
              </button>
            ))}
          </div>
          {tags.length ? (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {tags.slice(0, 2).map((t) => (
                <Badge
                  key={t}
                  variant="outline"
                  className="max-w-[100px] truncate text-[10px] font-normal"
                >
                  {t}
                </Badge>
              ))}
              {tags.length > 2 ? (
                <Badge variant="secondary" className="text-[10px] font-normal">
                  +{tags.length - 2}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div
        className="mt-2 flex gap-1"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <Link
          href={`/recruitment/candidates/${c.id}`}
          aria-label="View profile"
          className={cn(
            buttonVariants({ variant: "ghost", size: "md", isIconOnly: true }),
            "font-semibold h-8 w-8"
          )}
        >
          <Eye className="size-4" />
        </Link>
        <a
          href={`mailto:${c.email}`}
          aria-label="Send email"
          className={cn(
            buttonVariants({ variant: "ghost", size: "md", isIconOnly: true }),
            "font-semibold h-8 w-8"
          )}
        >
          <Mail className="size-4" />
        </a>
        <Button
          type="button"
          variant="ghost"
          isIconOnly
          className="h-8 w-8 text-[#991B1B] hover:text-[#991B1B]"
          aria-label="Reject"
          onClick={(e) => {
            e.stopPropagation();
            app.onReject?.();
          }}
        >
          <XCircle className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function KanbanColumn({
  stage,
  apps,
  children,
}: {
  stage: PipelineStage;
  apps: PipelineCardApp[];
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const isHired = stage === "HIRED";
  const isRejected = stage === "REJECTED";

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-xl border border-gray-200 bg-gray-50 p-3",
        isHired && "border-t-2 border-t-green-500",
        isRejected && "border-t-2 border-t-red-400",
        isOver && "border-dashed border-[#4CAF50] bg-[#E8F5E9]"
      )}
    >
      <div className="mb-2 flex items-center gap-2 rounded-lg px-1 py-1">
        <span className="text-sm font-semibold text-[#111827]">
          {pipelineStageLabel(stage)}
        </span>
        <span
          className="ml-auto inline-flex h-5 w-5 items-center justify-center rounded-full bg-gray-200 text-xs font-medium text-gray-600"
          aria-label={`${apps.length} candidates`}
        >
          {apps.length}
        </span>
      </div>
      <SortableContext items={apps.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[200px] flex-col gap-2">
          {children}
          {apps.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 text-xs text-gray-400">
              Drop candidates here
            </div>
          ) : null}
        </div>
      </SortableContext>
    </div>
  );
}

const EMPLOYEE_PREFILL_KEY = "hrms_employee_new_prefill";

function resolveTargetStage(
  overId: string | number,
  applications: PipelineApp[]
): PipelineStage | null {
  const id = String(overId);
  if ((PIPELINE_STAGES as string[]).includes(id)) {
    return id as PipelineStage;
  }
  const targetApp = applications.find((a) => a.id === id);
  return targetApp?.stage ?? null;
}

export function PipelineBoard() {
  const searchParams = useSearchParams();
  const jobIdParam = searchParams.get("jobId");
  const utils = trpc.useUtils();

  const { data: jobs = [], isLoading: jobsLoading } = useJobsForPipeline();
  const [jobId, setJobId] = React.useState<string | null>(jobIdParam);

  React.useEffect(() => {
    if (jobIdParam) setJobId(jobIdParam);
  }, [jobIdParam]);

  React.useEffect(() => {
    if (!jobId && jobs[0]?.id) {
      setJobId(jobs[0].id);
    }
  }, [jobId, jobs]);

  const { data: pipeline, isLoading: pipeLoading } = usePipelineByJob(
    jobId ?? undefined
  );

  const rejectApp = useRejectApplication();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const [conversion, setConversion] = React.useState<{
    applicationId: string;
    candidateId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    jobDepartmentId: string;
    jobTitle: string;
  } | null>(null);

  const updateStageMut = trpc.recruitment.updateApplicationStage.useMutation({
    onMutate: async (variables) => {
      if (!jobId) return {};
      await utils.recruitment.pipelineByJob.cancel({ jobId });
      const prev = utils.recruitment.pipelineByJob.getData({ jobId });
      utils.recruitment.pipelineByJob.setData({ jobId }, (old) => {
        if (!old) return old;
        const applications = old.applications.map((a) =>
          a.id === variables.applicationId ? { ...a, stage: variables.stage } : a
        );
        const stages = PIPELINE_STAGES;
        const byStage = {} as Record<PipelineStage, typeof applications>;
        for (const s of stages) byStage[s] = [];
        for (const a of applications) {
          byStage[a.stage].push(a);
        }
        return { ...old, applications, byStage };
      });
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (!jobId) return;
      toast.error(err.message ?? "Could not update stage");
      if (ctx?.prev) {
        utils.recruitment.pipelineByJob.setData({ jobId }, ctx.prev);
      }
    },
    onSettled: () => {
      if (jobId) void utils.recruitment.pipelineByJob.invalidate({ jobId });
      void utils.recruitment.listJobs.invalidate();
    },
  });

  const updateRatingMut = trpc.recruitment.updateApplicationRating.useMutation({
    onMutate: async (variables) => {
      if (!jobId) return {};
      await utils.recruitment.pipelineByJob.cancel({ jobId });
      const prev = utils.recruitment.pipelineByJob.getData({ jobId });
      utils.recruitment.pipelineByJob.setData({ jobId }, (old) => {
        if (!old) return old;
        const applications = old.applications.map((a) =>
          a.id === variables.applicationId ? { ...a, rating: variables.rating } : a
        );
        const byStage = { ...old.byStage };
        for (const s of PIPELINE_STAGES) {
          byStage[s] = applications.filter((a) => a.stage === s);
        }
        return { ...old, applications, byStage };
      });
      return { prev };
    },
    onError: (err, _v, ctx) => {
      if (!jobId) return;
      toast.error(err.message ?? "Could not save rating");
      if (ctx?.prev) {
        utils.recruitment.pipelineByJob.setData({ jobId }, ctx.prev);
      }
    },
    onSettled: () => {
      if (jobId) void utils.recruitment.pipelineByJob.invalidate({ jobId });
    },
  });

  function handleRatingChange(applicationId: string, rating: number | null) {
    updateRatingMut.mutate(
      { applicationId, rating },
      {
        onSuccess: () => toast.success("Rating updated"),
      }
    );
  }

  const handleDragEnd = React.useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || !jobId) return;
      const snap = utils.recruitment.pipelineByJob.getData({ jobId });
      if (!snap) return;

      const newStage = resolveTargetStage(over.id, snap.applications);
      if (!newStage) return;

      const applicationId = String(active.id);
      const app = snap.applications.find((a) => a.id === applicationId);
      if (!app || app.stage === newStage) return;

      if (newStage === "HIRED") {
        try {
          await updateStageMut.mutateAsync({ applicationId, stage: "HIRED" });
          setConversion({
            applicationId,
            candidateId: app.candidate.id,
            firstName: app.candidate.firstName,
            lastName: app.candidate.lastName,
            email: app.candidate.email,
            phone: app.candidate.phone,
            jobDepartmentId: app.job.departmentId,
            jobTitle: app.job.title,
          });
        } catch {
          /* onError toast handled by mutation */
        }
        return;
      }

      updateStageMut.mutate(
        { applicationId, stage: newStage },
        {
          onSuccess: () => toast.success("Stage updated"),
        }
      );
    },
    [jobId, utils.recruitment.pipelineByJob, updateStageMut]
  );

  function openConvertToEmployee() {
    if (!conversion) return;
    const payload = {
      firstName: conversion.firstName,
      lastName: conversion.lastName,
      email: conversion.email,
      phone: conversion.phone ?? "",
      jobTitle: conversion.jobTitle,
      departmentId: conversion.jobDepartmentId,
      employmentType: "FULL_TIME" as const,
      fromApplicationId: conversion.applicationId,
      fromCandidateId: conversion.candidateId,
    };
    try {
      sessionStorage.setItem(EMPLOYEE_PREFILL_KEY, JSON.stringify(payload));
    } catch {
      toast.error("Could not store prefill");
      return;
    }
    setConversion(null);
    window.location.href = "/people/employees/new";
  }

  const byStage = pipeline?.byStage;

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title="Recruitment pipeline"
        description="Drag candidates between stages."
      />

      <div className="w-64 max-w-xs">
        <LabelledSelect
          label="Job"
          value={jobId ?? ""}
          onChange={setJobId}
          disabled={jobsLoading}
          options={jobs.map((j) => ({ value: j.id, label: j.title }))}
        />
      </div>

      {!jobId || pipeLoading ? (
        <div className="flex min-h-[500px] gap-4 overflow-x-auto pb-4">
          {PIPELINE_STAGES.map((s) => (
            <div
              key={s}
              className="h-64 w-72 shrink-0 animate-pulse rounded-xl bg-gray-50"
            />
          ))}
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragEnd={handleDragEnd}
        >
          <div className="flex min-h-[500px] gap-4 overflow-x-auto pb-4">
            {PIPELINE_STAGES.map((stage) => {
              const apps: PipelineCardApp[] = (byStage?.[stage] ?? []).map(
                (a) => ({
                  ...a,
                  onReject: () => {
                    rejectApp.mutate(
                      { applicationId: a.id },
                      {
                        onSuccess: () => {
                          toast.success("Candidate rejected");
                          void utils.recruitment.pipelineByJob.invalidate({
                            jobId: jobId!,
                          });
                        },
                        onError: (e) =>
                          toast.error(e.message ?? "Could not reject"),
                      }
                    );
                  },
                })
              );
              return (
                <KanbanColumn key={stage} stage={stage} apps={apps}>
                  {apps.map((app) => (
                    <SortablePipelineCard
                      key={app.id}
                      app={app}
                      disabled={updateStageMut.isPending}
                      onRatingChange={handleRatingChange}
                    />
                  ))}
                </KanbanColumn>
              );
            })}
          </div>
        </DndContext>
      )}

      <Dialog open={Boolean(conversion)} onOpenChange={() => setConversion(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {conversion
                ? `Convert ${conversion.firstName} ${conversion.lastName} to Employee?`
                : ""}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-sm text-[#6B7280]">
                <p>
                  <span className="font-medium text-[#111827]">Email:</span>{" "}
                  {conversion?.email}
                </p>
                <p>
                  <span className="font-medium text-[#111827]">Applied role:</span>{" "}
                  {conversion?.jobTitle}
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setConversion(null)}>
              Keep as Candidate
            </Button>
            <Button type="button" variant="primary" onClick={openConvertToEmployee}>
              Convert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LabelledSelect({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium text-[#111827]">{label}</span>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="h-9 w-full max-w-xs" aria-label={label}>
          <SelectValue placeholder="Select job" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
