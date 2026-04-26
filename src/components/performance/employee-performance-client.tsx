"use client";

import * as React from "react";
import { format, isBefore, startOfDay } from "date-fns";
import DOMPurify from "isomorphic-dompurify";
import { Calendar, ChevronDown } from "lucide-react";
import {
  AppraisalCycleStatus,
  PerformanceReviewType,
  PerformanceReviewStatus,
} from "@prisma/client";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type ReviewRow = RouterOutputs["performance"]["myPerformance"]["reviews"][number];
import {
  averageScore,
  COMPETENCY_KEYS,
  PROBATION_COMPETENCIES,
  RATING_LABELS,
} from "@/lib/performance-constants";
import { CompetencyRating } from "@/components/performance/competency-rating";
import { GoalList } from "@/components/goals/GoalList";
import { RichTextEditor } from "@/components/recruitment/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";

function parseScores(raw: unknown): Record<string, number> {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, number> = {};
  for (const k of COMPETENCY_KEYS) {
    const v = o[k];
    out[k] = typeof v === "number" && v >= 1 && v <= 5 ? v : 3;
  }
  return out;
}

function parseComments(raw: unknown): Record<string, string> {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const k of COMPETENCY_KEYS) {
    const v = o[k];
    out[k] = typeof v === "string" ? v : "";
  }
  return out;
}

function responsePlain(htmlOrText: string | null | undefined): string {
  if (!htmlOrText) return "";
  if (!htmlOrText.includes("<")) return htmlOrText;
  return htmlOrText
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function reviewerDisplay(r: ReviewRow): string {
  const emp = r.reviewer.employee;
  if (emp) return `${emp.firstName} ${emp.lastName}`;
  return r.reviewer.email;
}

function EmployeeSelfAssessmentForm({
  reviewId,
  onClose,
}: {
  reviewId: string;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const { data: r, isLoading } = trpc.performance.getMyReviewById.useQuery({
    id: reviewId,
  });

  const [scores, setScores] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(COMPETENCY_KEYS.map((k) => [k, 3]))
  );
  const [compComments, setCompComments] = React.useState<Record<string, string>>(
    () => Object.fromEntries(COMPETENCY_KEYS.map((k) => [k, ""]))
  );
  const [responseHtml, setResponseHtml] = React.useState("<p></p>");
  const [responsePlainText, setResponsePlainText] = React.useState("");

  React.useEffect(() => {
    if (!r) return;
    const es = r.employeeScores
      ? parseScores(r.employeeScores)
      : parseScores({});
    setScores(es);
    setCompComments(
      r.employeeCompetencyComments
        ? parseComments(r.employeeCompetencyComments)
        : Object.fromEntries(COMPETENCY_KEYS.map((k) => [k, ""]))
    );
    const isProbation = r.type !== PerformanceReviewType.APPRAISAL;
    if (isProbation) {
      setResponsePlainText(responsePlain(r.employeeResponse));
    } else {
      setResponseHtml(r.employeeResponse ?? "<p></p>");
    }
  }, [r]);

  const save = trpc.performance.submitEmployeeReview.useMutation({
    onSuccess: (_, v) => {
      toast.success(v.submit ? "Submitted" : "Draft saved");
      void utils.performance.getMyReviewById.invalidate({ id: reviewId });
      void utils.performance.myPerformance.invalidate();
      if (v.submit) onClose();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  if (isLoading || !r) {
    return (
      <p className="p-4 text-sm text-muted-foreground">Loading…</p>
    );
  }

  const isAppraisal = r.type === PerformanceReviewType.APPRAISAL;
  const isProbation = !isAppraisal;
  const cycleOpen =
    r.appraisalCycle?.status === AppraisalCycleStatus.ACTIVE &&
    r.appraisalCycle.selfAssessmentEnabled;
  const probationReady =
    r.type !== PerformanceReviewType.APPRAISAL && r.managerSubmittedAt;

  const canEditSelf =
    !r.employeeSubmittedAt &&
    ((isAppraisal && cycleOpen) || probationReady);

  const locked =
    !!r.employeeSubmittedAt || r.status === PerformanceReviewStatus.COMPLETE;

  const overall = averageScore(scores);

  function payload(submit: boolean) {
    return {
      id: reviewId,
      employeeScores: scores,
      employeeCompetencyComments: compComments,
      employeeResponse: isProbation
        ? responsePlainText
        : responseHtml,
      submit,
    };
  }

  return (
    <div className="max-h-[min(85vh,720px)] space-y-6 overflow-y-auto p-1">
      <div>
        <p className="text-sm text-muted-foreground">
          {r.type.replace(/_/g, " ")} ·{" "}
          {format(r.periodStart, "d MMM")} – {format(r.periodEnd, "d MMM yyyy")}
        </p>
        {isAppraisal && !cycleOpen ? (
          <p className="mt-2 text-sm text-amber-800">
            Self-assessment opens when your appraisal cycle is active.
          </p>
        ) : null}
        {!isAppraisal && !r.managerSubmittedAt ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Your manager must submit their review before you can respond.
          </p>
        ) : null}
      </div>

      {r.managerSubmittedAt && r.managerComments ? (
        <div className="rounded-xl border border-border bg-[#F8FAFC] p-4 dark:bg-muted/30">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Manager comments
          </p>
          <div
            className="prose prose-sm mt-2 max-w-none"
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(r.managerComments),
            }}
          />
        </div>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-base font-medium">Your self-assessment</h3>
        <p className="text-sm text-muted-foreground">
          Overall (self):{" "}
          <span className="font-semibold text-foreground">
            {overall.toFixed(2)}
          </span>{" "}
          / 5
        </p>
        <div className="space-y-4">
          {PROBATION_COMPETENCIES.map((c) => (
            <CompetencyRating
              key={c.key}
              idPrefix={`self-${c.key}`}
              label={c.label}
              description={c.description}
              value={scores[c.key] ?? 3}
              onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))}
              comment={compComments[c.key] ?? ""}
              onCommentChange={(v) =>
                setCompComments((x) => ({ ...x, [c.key]: v }))
              }
              disabled={!canEditSelf || locked}
            />
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-sm font-medium">Your comments</p>
        {isProbation ? (
          <Textarea
            value={responsePlainText}
            onChange={(e) => setResponsePlainText(e.target.value)}
            disabled={!canEditSelf || locked}
            placeholder="Reflections, achievements, support needed…"
            rows={5}
            className="text-sm"
          />
        ) : (
          <RichTextEditor
            value={responseHtml}
            onChange={setResponseHtml}
            placeholder="Reflections, achievements, support needed…"
            disabled={!canEditSelf || locked}
          />
        )}
      </section>

      {canEditSelf && !locked ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            isDisabled={save.isPending}
            onClick={() => save.mutate(payload(false))}
          >
            Save draft
          </Button>
          <Button
            type="button"
            isDisabled={save.isPending}
            onClick={() => save.mutate(payload(true))}
          >
            Submit
          </Button>
        </div>
      ) : locked ? (
        <p className="text-sm text-muted-foreground">
          Submitted{" "}
          {r.employeeSubmittedAt
            ? format(r.employeeSubmittedAt, "d MMM yyyy")
            : ""}
          .
        </p>
      ) : null}
    </div>
  );
}

function reviewCardStatus(r: ReviewRow) {
  if (r.status === PerformanceReviewStatus.COMPLETE) return "Complete";
  if (r.type === PerformanceReviewType.APPRAISAL) {
    if (r.appraisalCycle?.status !== AppraisalCycleStatus.ACTIVE)
      return "Cycle not open";
    if (!r.appraisalCycle?.selfAssessmentEnabled) return "No self-assessment";
    if (!r.employeeSubmittedAt) return "Self-assessment due";
    if (r.status === PerformanceReviewStatus.AWAITING_MANAGER)
      return "Awaiting manager";
    return r.status.replace(/_/g, " ");
  }
  if (r.managerSubmittedAt && !r.employeeSubmittedAt)
    return "Your response due";
  if (!r.managerSubmittedAt) return "Awaiting manager";
  return r.status.replace(/_/g, " ");
}

export function EmployeePerformanceClient() {
  const { data, isLoading } = trpc.performance.myPerformance.useQuery();
  const [dialogId, setDialogId] = React.useState<string | null>(null);

  const reviews = data?.reviews ?? [];
  const employeeId = data?.employeeId;
  const today = startOfDay(new Date());

  const upcoming = reviews.filter(
    (r) =>
      r.status !== PerformanceReviewStatus.COMPLETE &&
      !isBefore(r.periodEnd, today)
  );
  const past = reviews.filter(
    (r) =>
      r.status === PerformanceReviewStatus.COMPLETE ||
      isBefore(r.periodEnd, today)
  );

  const activeAppraisal = reviews.find(
    (r) =>
      r.type === PerformanceReviewType.APPRAISAL &&
      r.appraisalCycle?.status === AppraisalCycleStatus.ACTIVE &&
      r.appraisalCycle.selfAssessmentEnabled
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="My performance"
        description="Reviews, goals, and self-assessments."
      />

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Upcoming reviews</h2>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : upcoming.length ? (
          <ul className="space-y-3">
            {upcoming.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 shadow-sm dark:bg-card"
              >
                <div>
                  <p className="font-medium">{r.type.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">
                    Next: {format(r.periodEnd, "d MMM yyyy")} · Reviewer:{" "}
                    {reviewerDisplay(r)}
                    {r.appraisalCycle ? ` · ${r.appraisalCycle.name}` : ""}
                  </p>
                  <Badge variant="outline" className="mt-2 font-normal">
                    {reviewCardStatus(r)}
                  </Badge>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDialogId(r.id)}
                >
                  Prepare
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
            <Calendar className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
            No upcoming reviews.
          </div>
        )}
      </section>

      {activeAppraisal ? (
        <section className="space-y-4">
          <h2 className="text-lg font-medium">Active appraisal</h2>
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <p className="font-medium">
              {activeAppraisal.appraisalCycle?.name ?? "Appraisal cycle"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {format(activeAppraisal.periodStart, "d MMM yyyy")} –{" "}
              {format(activeAppraisal.periodEnd, "d MMM yyyy")}
            </p>
            <Button
              type="button"
              className="mt-4"
              size="sm"
              onClick={() => setDialogId(activeAppraisal.id)}
            >
              {activeAppraisal.employeeSubmittedAt
                ? "View self-assessment"
                : "Continue self-assessment"}
            </Button>
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Past reviews</h2>
        {!isLoading && past.length ? (
          <ul className="space-y-2">
            {past.map((r) => {
              const mgrScores = parseScores(r.scores);
              return (
                <li key={r.id}>
                  <Collapsible className="group rounded-xl border border-border bg-white shadow-sm dark:bg-card">
                    <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/40">
                      <div>
                        <p className="font-medium">{r.type.replace(/_/g, " ")}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(r.periodStart, "d MMM yyyy")} –{" "}
                          {format(r.periodEnd, "d MMM yyyy")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="tabular-nums">
                          {Number(r.overallScore).toFixed(1)} / 5
                        </Badge>
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="space-y-4 border-t border-border px-4 pb-4 pt-3 text-sm">
                        <div>
                          <p className="text-xs font-medium uppercase text-muted-foreground">
                            Manager ratings
                          </p>
                          <ul className="mt-2 space-y-1">
                            {PROBATION_COMPETENCIES.map((c) => (
                              <li
                                key={c.key}
                                className="flex justify-between gap-2"
                              >
                                <span className="text-muted-foreground">
                                  {c.label}
                                </span>
                                <span className="tabular-nums font-medium">
                                  {mgrScores[c.key] ?? "—"} —{" "}
                                  {RATING_LABELS[mgrScores[c.key] ?? 3] ?? ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {r.managerComments ? (
                          <div>
                            <p className="text-xs font-medium uppercase text-muted-foreground">
                              Manager comments
                            </p>
                            <div
                              className="prose prose-sm mt-2 max-w-none"
                              dangerouslySetInnerHTML={{
                                __html: DOMPurify.sanitize(r.managerComments),
                              }}
                            />
                          </div>
                        ) : null}
                        {r.employeeResponse ? (
                          <div>
                            <p className="text-xs font-medium uppercase text-muted-foreground">
                              Your response
                            </p>
                            <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm">
                              {responsePlain(r.employeeResponse)}
                            </p>
                          </div>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setDialogId(r.id)}
                        >
                          Open full detail
                        </Button>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </li>
              );
            })}
          </ul>
        ) : !isLoading ? (
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
            <Calendar className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
            No completed reviews yet.
          </div>
        ) : null}
      </section>

      {employeeId ? (
        <GoalList employeeId={employeeId} canEdit title="My goals" />
      ) : null}

      <Dialog open={!!dialogId} onOpenChange={(o) => !o && setDialogId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Review & self-assessment</DialogTitle>
          </DialogHeader>
          {dialogId ? (
            <EmployeeSelfAssessmentForm
              reviewId={dialogId}
              onClose={() => setDialogId(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
