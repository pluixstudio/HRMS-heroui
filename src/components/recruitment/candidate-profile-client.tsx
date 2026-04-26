"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import DOMPurify from "isomorphic-dompurify";
import {
  CalendarPlus,
  ChevronDown,
  Clock,
  ExternalLink,
  Mail,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import type { PipelineStage } from "@prisma/client";
import {
  useAddApplicationTag,
  useApplicationTimeline,
  useCandidate,
  useCreateInterviewNote,
  useInterviewNotes,
  useRemoveApplicationTag,
} from "@/hooks/useCandidates";
import { useRejectApplication } from "@/hooks/useApplications";
import {
  PIPELINE_STAGES,
  pipelineStageBadgeStatus,
  pipelineStageLabel,
} from "@/lib/recruitment-format";
import { trpc } from "@/lib/trpc/react";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { CvPdfViewer } from "@/components/recruitment/cv-pdf-viewer";
import { DatePickerString } from "@/components/ui/date-picker";
import { toast } from "sonner";

const EMPLOYEE_PREFILL_KEY = "hrms_employee_new_prefill";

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

function coverLooksLikeHtml(s: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(s.trim());
}

export function CandidateProfileClient({ candidateId }: { candidateId: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { data: candidate, isLoading, isError, error } =
    useCandidate(candidateId);

  const [applicationId, setApplicationId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (candidate?.applications[0]?.id) {
      setApplicationId((prev) => prev ?? candidate.applications[0]!.id);
    }
  }, [candidate]);

  const activeApp = candidate?.applications.find((a) => a.id === applicationId);
  const tags = parseTags(activeApp?.tags);

  const notesQ = useInterviewNotes(applicationId ?? undefined);
  const timelineQ = useApplicationTimeline(applicationId ?? undefined);

  const updateStage = trpc.recruitment.updateApplicationStage.useMutation({
    onMutate: async (variables) => {
      await utils.recruitment.getCandidate.cancel({ id: candidateId });
      const prev = utils.recruitment.getCandidate.getData({ id: candidateId });
      utils.recruitment.getCandidate.setData({ id: candidateId }, (old) => {
        if (!old) return old;
        return {
          ...old,
          applications: old.applications.map((a) =>
            a.id === variables.applicationId
              ? { ...a, stage: variables.stage }
              : a
          ),
        };
      });
      return { prev };
    },
    onError: (err, _v, ctx) => {
      toast.error(err.message ?? "Could not update");
      if (ctx?.prev) {
        utils.recruitment.getCandidate.setData({ id: candidateId }, ctx.prev);
      }
    },
    onSuccess: (_data, variables) => {
      toast.success("Stage updated");
      void utils.recruitment.applicationTimeline.invalidate({
        applicationId: variables.applicationId,
      });
      void utils.recruitment.pipelineByJob.invalidate();
    },
    onSettled: () => {
      void utils.recruitment.getCandidate.invalidate({ id: candidateId });
    },
  });

  const updateRating = trpc.recruitment.updateApplicationRating.useMutation({
    onMutate: async (variables) => {
      await utils.recruitment.getCandidate.cancel({ id: candidateId });
      const prev = utils.recruitment.getCandidate.getData({ id: candidateId });
      utils.recruitment.getCandidate.setData({ id: candidateId }, (old) => {
        if (!old) return old;
        return {
          ...old,
          applications: old.applications.map((a) =>
            a.id === variables.applicationId
              ? { ...a, rating: variables.rating }
              : a
          ),
        };
      });
      return { prev };
    },
    onError: (err, _v, ctx) => {
      toast.error(err.message ?? "Could not save");
      if (ctx?.prev) {
        utils.recruitment.getCandidate.setData({ id: candidateId }, ctx.prev);
      }
    },
    onSuccess: () => {
      toast.success("Rating saved");
    },
    onSettled: () => {
      void utils.recruitment.getCandidate.invalidate({ id: candidateId });
    },
  });

  const rejectApp = useRejectApplication();
  const addTag = useAddApplicationTag();
  const removeTag = useRemoveApplicationTag();
  const createNote = useCreateInterviewNote();

  const [tagInput, setTagInput] = React.useState("");
  const [interviewOpen, setInterviewOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [noteFormOpen, setNoteFormOpen] = React.useState(false);
  const [round, setRound] = React.useState("Interview");
  const [noteDateStr, setNoteDateStr] = React.useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [noteTimeStr, setNoteTimeStr] = React.useState(() =>
    format(new Date(), "HH:mm")
  );
  const [noteBody, setNoteBody] = React.useState("");
  const [noteRating, setNoteRating] = React.useState<number | null>(null);

  const fullName = candidate
    ? `${candidate.firstName} ${candidate.lastName}`
    : "";
  const hue = candidate ? nameHue(fullName) : 0;
  const initials = candidate
    ? `${candidate.firstName[0] ?? ""}${candidate.lastName[0] ?? ""}`.toUpperCase()
    : "";

  function prefillEmployee() {
    if (!candidate || !activeApp) return;
    const payload = {
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      email: candidate.email,
      phone: candidate.phone ?? "",
      jobTitle: activeApp.job.title,
      departmentId: activeApp.job.departmentId,
      employmentType: "FULL_TIME" as const,
      fromCandidateId: candidate.id,
      fromApplicationId: activeApp.id,
    };
    try {
      sessionStorage.setItem(EMPLOYEE_PREFILL_KEY, JSON.stringify(payload));
    } catch {
      toast.error("Could not store prefill");
      return;
    }
    router.push("/people/employees/new");
  }

  async function submitInterview() {
    if (!applicationId || !noteBody.trim()) {
      toast.error("Add interview notes");
      return;
    }
    const when = new Date(`${noteDateStr}T${noteTimeStr}`);
    if (Number.isNaN(when.getTime())) {
      toast.error("Invalid date or time");
      return;
    }
    try {
      await createNote.mutateAsync({
        applicationId,
        round,
        notes: noteBody.trim(),
        date: when,
        rating: noteRating,
      });
      toast.success("Interview note saved");
      setInterviewOpen(false);
      setNoteFormOpen(false);
      setNoteBody("");
      setNoteRating(null);
      await utils.recruitment.listInterviewNotes.invalidate({ applicationId });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }

  if (isError) {
    return (
      <div>
        <p className="text-sm text-destructive">
          {error?.message ?? "Could not load candidate."}
        </p>
      </div>
    );
  }

  if (isLoading || !candidate) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-10 w-64 rounded bg-[#E2E8F0]" />
        <div className="h-64 rounded-xl bg-[#F8FAFC]" />
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Avatar className="size-20 shrink-0 border-2 border-[#E2E8F0]">
            <AvatarFallback
              className="text-lg font-semibold"
              style={{
                backgroundColor: `hsl(${hue} 55% 90%)`,
                color: `hsl(${hue} 45% 28%)`,
              }}
            >
              {initials}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
              {candidate.firstName} {candidate.lastName}
            </h1>
            <p className="mt-1 text-sm text-[#374151]">{candidate.email}</p>
            {candidate.phone ? (
              <p className="mt-0.5 text-sm text-[#374151]">{candidate.phone}</p>
            ) : (
              <p className="mt-0.5 text-sm text-[#6B7280]">No phone on file</p>
            )}
            {activeApp ? (
              <p className="mt-2 text-sm text-[#6B7280]">
                Applied for{" "}
                <span className="font-medium text-[#111827]">
                  {activeApp.job.title}
                </span>{" "}
                · {activeApp.job.department.name}
              </p>
            ) : (
              <p className="mt-2 text-sm text-[#6B7280]">No applications</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {activeApp ? (
                <>
                  <Badge
                    status={pipelineStageBadgeStatus(activeApp.stage)}
                    className="capitalize"
                  >
                    {pipelineStageLabel(activeApp.stage)}
                  </Badge>
                  <Select
                    value={activeApp.stage}
                    onValueChange={(v) => {
                      updateStage.mutate({
                        applicationId: activeApp.id,
                        stage: v as PipelineStage,
                      });
                    }}
                  >
                    <SelectTrigger
                      className="h-9 w-[220px]"
                      aria-label="Change stage"
                    >
                      <SelectValue placeholder="Move to stage" />
                    </SelectTrigger>
                    <SelectContent>
                      {PIPELINE_STAGES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {pipelineStageLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            onClick={() => setInterviewOpen(true)}
            isDisabled={!activeApp}
          >
            <CalendarPlus className="mr-2 size-4" aria-hidden />
            Schedule interview
          </Button>
          <a
            href={`mailto:${candidate.email}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "font-semibold inline-flex h-9 items-center"
            )}
          >
            <Mail className="mr-2 size-4" aria-hidden />
            Send email
          </a>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="h-9"
            onClick={prefillEmployee}
            isDisabled={!activeApp}
          >
            <UserPlus className="mr-2 size-4" aria-hidden />
            Convert to employee
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            className="h-9"
            isDisabled={!activeApp}
            onClick={() => setRejectOpen(true)}
          >
            Reject
          </Button>
        </div>
      </div>

      {activeApp ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">
            Rating
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                className="rounded p-1 text-amber-400 transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF50]/40"
                aria-label={`Rate ${n} stars`}
                onClick={() =>
                  updateRating.mutate({
                    applicationId: activeApp.id,
                    rating: activeApp.rating === n ? null : n,
                  })
                }
              >
                <Star
                  className={cn(
                    "size-7",
                    activeApp.rating != null && n <= activeApp.rating
                      ? "fill-current"
                      : "text-gray-200"
                  )}
                  aria-hidden
                />
              </button>
            ))}
            {activeApp.rating != null ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-2 h-9 text-xs"
                onClick={() =>
                  updateRating.mutate({
                    applicationId: activeApp.id,
                    rating: null,
                  })
                }
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {activeApp ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <Label className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">
            Tags
          </Label>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = tagInput.trim();
              if (!t) return;
              addTag.mutate(
                { applicationId: activeApp.id, tag: t },
                {
                  onSuccess: () => {
                    setTagInput("");
                    void utils.recruitment.getCandidate.invalidate({
                      id: candidateId,
                    });
                  },
                  onError: (err) => toast.error(err.message ?? "Failed"),
                }
              );
            }}
          >
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Add tag, press Enter"
              className="h-9 max-w-xs"
              aria-label="New tag"
            />
            <Button type="submit" size="sm" className="h-9" variant="secondary">
              Add
            </Button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Badge
                key={t}
                variant="outline"
                className="gap-1 pr-1 font-normal"
              >
                {t}
                <button
                  type="button"
                  className="rounded p-0.5 hover:bg-gray-100"
                  aria-label={`Remove ${t}`}
                  onClick={() =>
                    removeTag.mutate(
                      { applicationId: activeApp.id, tag: t },
                      {
                        onSuccess: () =>
                          void utils.recruitment.getCandidate.invalidate({
                            id: candidateId,
                          }),
                      }
                    )
                  }
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      {candidate.applications.length > 1 ? (
        <div className="max-w-md">
          <Label>Application</Label>
          <Select
            value={applicationId ?? ""}
            onValueChange={setApplicationId}
          >
            <SelectTrigger className="mt-1 h-10">
              <SelectValue placeholder="Select application" />
            </SelectTrigger>
            <SelectContent>
              {candidate.applications.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.job.title} · {pipelineStageLabel(a.stage)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <Tabs defaultValue="application" className="w-full">
        <TabsList>
          <TabsTrigger value="application">Application</TabsTrigger>
          <TabsTrigger value="interviews">Interview notes</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>

        <TabsContent value="application" className="mt-4 space-y-6">
          {activeApp ? (
            <>
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">CV</h3>
                <div className="mt-2">
                  <CvPdfViewer url={candidate.cvUrl} />
                </div>
              </div>
              {(candidate.linkedinUrl || candidate.portfolioUrl) && (
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">Links</h3>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {candidate.linkedinUrl ? (
                      <a
                        href={candidate.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "font-semibold inline-flex h-9 items-center"
                        )}
                      >
                        <ExternalLink className="mr-2 size-4" aria-hidden />
                        LinkedIn
                      </a>
                    ) : null}
                    {candidate.portfolioUrl ? (
                      <a
                        href={candidate.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "font-semibold inline-flex h-9 items-center"
                        )}
                      >
                        <ExternalLink className="mr-2 size-4" aria-hidden />
                        Portfolio
                      </a>
                    ) : null}
                  </div>
                </div>
              )}
              {candidate.coverLetter ? (
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Cover letter
                  </h3>
                  {coverLooksLikeHtml(candidate.coverLetter) ? (
                    <div
                      className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#374151] [&_a]:text-[#2E7D32] [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(candidate.coverLetter),
                      }}
                    />
                  ) : (
                    <div className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#374151] whitespace-pre-wrap">
                      {candidate.coverLetter}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#6B7280]">No cover letter.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-[#6B7280]">Select an application.</p>
          )}
        </TabsContent>

        <TabsContent value="interviews" className="mt-4 space-y-4">
          <Collapsible open={noteFormOpen} onOpenChange={setNoteFormOpen}>
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1"
                isDisabled={!activeApp}
              >
                Add note
                <ChevronDown
                  className={cn(
                    "size-4 transition-transform",
                    noteFormOpen && "rotate-180"
                  )}
                  aria-hidden
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4 space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="space-y-1">
                <Label htmlFor="inline-round">Round</Label>
                <Input
                  id="inline-round"
                  value={round}
                  onChange={(e) => setRound(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Date & time</Label>
                <div className="flex flex-wrap gap-2">
                  <DatePickerString
                    id="inline-date"
                    value={noteDateStr}
                    onChange={setNoteDateStr}
                    className="min-w-[200px] flex-1"
                  />
                  <div
                    className={cn(
                      "relative min-w-[7.5rem] flex-1",
                      formControlIconSvg
                    )}
                  >
                    <Clock
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
                      aria-hidden
                    />
                    <Input
                      id="inline-time"
                      type="time"
                      value={noteTimeStr}
                      onChange={(e) => setNoteTimeStr(e.target.value)}
                      className="h-9 pl-9"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Rating (optional)</Label>
                <div className="flex gap-1">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={cn(
                        "rounded p-1",
                        noteRating === n && "bg-amber-50"
                      )}
                      onClick={() =>
                        setNoteRating((r) => (r === n ? null : n))
                      }
                    >
                      <Star
                        className={cn(
                          "size-6",
                          noteRating != null && n <= noteRating
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-200"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="inline-notes">Notes</Label>
                <Textarea
                  id="inline-notes"
                  rows={4}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isDisabled={createNote.isPending || !activeApp}
                onClick={() => void submitInterview()}
              >
                Submit note
              </Button>
            </CollapsibleContent>
          </Collapsible>

          {notesQ.isLoading ? (
            <p className="text-sm text-[#6B7280]">Loading…</p>
          ) : !notesQ.data?.length ? (
            <p className="text-sm text-[#6B7280]">No interview notes yet.</p>
          ) : (
            <ul className="space-y-4">
              {notesQ.data.map((n) => {
                const reviewerName = n.reviewer.employee
                  ? `${n.reviewer.employee.firstName} ${n.reviewer.employee.lastName}`
                  : n.reviewer.email;
                const rInitials = n.reviewer.employee
                  ? `${n.reviewer.employee.firstName[0] ?? ""}${n.reviewer.employee.lastName[0] ?? ""}`.toUpperCase()
                  : (n.reviewer.email[0] ?? "?").toUpperCase();
                const rh = nameHue(reviewerName);
                return (
                  <li
                    key={n.id}
                    className="rounded-lg border border-[#E2E8F0] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9 border border-[#E2E8F0]">
                          <AvatarFallback
                            className="text-xs"
                            style={{
                              backgroundColor: `hsl(${rh} 55% 90%)`,
                              color: `hsl(${rh} 45% 28%)`,
                            }}
                          >
                            {rInitials}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <span className="font-medium text-[#111827]">
                            {n.round}
                          </span>
                          <p className="text-xs text-[#6B7280]">{reviewerName}</p>
                        </div>
                      </div>
                      <span className="text-xs text-[#6B7280]">
                        {format(n.date, "MMM d, yyyy")}
                      </span>
                    </div>
                    {n.rating ? (
                      <div className="mt-2 flex gap-0.5 text-amber-500">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              "size-4",
                              i < n.rating! ? "fill-current" : "text-gray-200"
                            )}
                            aria-hidden
                          />
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-2 text-sm text-[#374151] whitespace-pre-wrap">
                      {n.notes}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="timeline" className="mt-4">
          {timelineQ.isLoading ? (
            <p className="text-sm text-[#6B7280]">Loading…</p>
          ) : !timelineQ.data?.length ? (
            <p className="text-sm text-[#6B7280]">
              No stage changes logged yet.
            </p>
          ) : (
            <ul className="relative space-y-4 border-l-2 border-[#E2E8F0] pl-4">
              {timelineQ.data.map((row) => {
                const meta = row.metadata as
                  | { from?: string; to?: string; field?: string }
                  | null;
                const stageText =
                  meta?.field === "stage" && meta.from && meta.to
                    ? `${pipelineStageLabel(meta.from as PipelineStage)} → ${pipelineStageLabel(meta.to as PipelineStage)}`
                    : `${row.action} ${row.entityType}`;
                const actor = row.user?.employee
                  ? `${row.user.employee.firstName} ${row.user.employee.lastName}`
                  : row.user?.email ?? "System";
                return (
                  <li key={row.id} className="relative">
                    <span className="absolute -left-[calc(0.5rem+2px)] top-1.5 size-2 rounded-full bg-[#2E7D32]" />
                    <p className="text-sm text-[#111827]">{stageText}</p>
                    <p className="text-xs text-[#6B7280]">
                      {actor} ·{" "}
                      {formatDistanceToNow(row.createdAt, { addSuffix: true })}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={interviewOpen} onOpenChange={setInterviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule interview</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="round">Round</Label>
              <Input
                id="round"
                value={round}
                onChange={(e) => setRound(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Date & time</Label>
              <div className="flex flex-wrap gap-2">
                <DatePickerString
                  id="idate"
                  value={noteDateStr}
                  onChange={setNoteDateStr}
                  className="min-w-[200px] flex-1"
                />
                <div
                  className={cn(
                    "relative min-w-[7.5rem] flex-1",
                    formControlIconSvg
                  )}
                >
                  <Clock
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
                    aria-hidden
                  />
                  <Input
                    id="idate-time"
                    type="time"
                    value={noteTimeStr}
                    onChange={(e) => setNoteTimeStr(e.target.value)}
                    className="h-9 pl-9"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="inotes">Notes</Label>
              <Textarea
                id="inotes"
                rows={4}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Rating (optional)</Label>
              <div className="flex gap-1">
                {([1, 2, 3, 4, 5] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={cn(
                      "rounded p-1",
                      noteRating === n && "bg-amber-50"
                    )}
                    onClick={() =>
                      setNoteRating((r) => (r === n ? null : n))
                    }
                  >
                    <Star
                      className={cn(
                        "size-6",
                        noteRating != null && n <= noteRating
                          ? "fill-amber-400 text-amber-400"
                          : "text-gray-200"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setInterviewOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              isDisabled={createNote.isPending}
              onClick={() => void submitInterview()}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject candidate?</DialogTitle>
            <DialogDescription>
              Their application will move to Rejected. You can still view their
              profile later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isDisabled={!activeApp || rejectApp.isPending}
              onClick={() => {
                if (!activeApp) return;
                rejectApp.mutate(
                  { applicationId: activeApp.id },
                  {
                    onSuccess: () => {
                      toast.success("Application rejected");
                      setRejectOpen(false);
                      void utils.recruitment.getCandidate.invalidate({
                        id: candidateId,
                      });
                      void utils.recruitment.applicationTimeline.invalidate({
                        applicationId: activeApp.id,
                      });
                      void utils.recruitment.pipelineByJob.invalidate();
                    },
                    onError: (e) =>
                      toast.error(e.message ?? "Could not reject"),
                  }
                );
              }}
            >
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
