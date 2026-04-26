"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { PerformanceRecommendation } from "@prisma/client";
import { PerformanceReviewType } from "@prisma/client";
import { format } from "date-fns";
import { trpc } from "@/lib/trpc/react";
import {
  averageScore,
  COMPETENCY_KEYS,
  PROBATION_COMPETENCIES,
} from "@/lib/performance-constants";
import { CompetencyRating } from "@/components/performance/competency-rating";
import { RichTextEditor } from "@/components/recruitment/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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

function probationTypeLabel(t: PerformanceReviewType): string {
  switch (t) {
    case PerformanceReviewType.PROBATION_30:
      return "30-day review";
    case PerformanceReviewType.PROBATION_60:
      return "60-day review";
    case PerformanceReviewType.PROBATION_90:
      return "90-day review";
    default:
      return t.replace(/_/g, " ");
  }
}

function overallColor(score: number): string {
  if (score < 2) return "#991B1B";
  if (score < 3) return "#D97706";
  if (score < 4) return "#2E7D32";
  return "#065F46";
}

function OverallScoreRing({ score }: { score: number }) {
  const max = 5;
  const pct = Math.min(1, Math.max(0, score / max));
  const color = overallColor(score);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dash = pct * circumference;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative size-[140px]">
        <svg
          className="size-full -rotate-90"
          viewBox="0 0 120 120"
          aria-hidden
        >
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            className="stroke-muted"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={`${dash} ${circumference}`}
            strokeLinecap="round"
            className="transition-[stroke-dasharray] duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums" style={{ color }}>
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-muted-foreground">/ 5.0</span>
        </div>
      </div>
    </div>
  );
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

const REC_OPTIONS: {
  value: PerformanceRecommendation;
  label: string;
  description: string;
  ring: string;
  dot: string;
  accent: string;
}[] = [
  {
    value: "CONFIRM",
    label: "Confirm employment",
    description:
      "Performance meets expectations; continue employment as planned.",
    ring: "border-[#065F46]",
    dot: "bg-[#065F46]",
    accent: "text-[#065F46]",
  },
  {
    value: "EXTEND",
    label: "Extend probation",
    description:
      "More time is needed to assess fit; extend the probation period.",
    ring: "border-[#92400E]",
    dot: "bg-[#92400E]",
    accent: "text-[#92400E]",
  },
  {
    value: "TERMINATE",
    label: "Terminate",
    description:
      "Probation outcomes do not support continuing employment.",
    ring: "border-[#991B1B]",
    dot: "bg-[#991B1B]",
    accent: "text-[#991B1B]",
  },
];

export function ProbationReviewFormClient() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";

  const { data: r, isLoading } = trpc.performance.getReviewById.useQuery(
    { id },
    { enabled: !!id }
  );

  const employeeId = r?.employee.id;

  const { data: priorReviews } =
    trpc.performance.listPerformanceReviewsByEmployee.useQuery(
      { employeeId: employeeId ?? "" },
      { enabled: !!employeeId && !!r }
    );

  const { data: employeeGoals } = trpc.performance.listGoals.useQuery(
    { employeeId: employeeId ?? "" },
    { enabled: !!employeeId && !!r }
  );

  const utils = trpc.useUtils();
  const save = trpc.performance.submitManagerReview.useMutation({
    onSuccess: (_, v) => {
      toast.success(v.submit ? "Review submitted" : "Draft saved");
      void utils.performance.getReviewById.invalidate({ id });
      void utils.performance.listProbationMilestones.invalidate();
      void utils.performance.listPerformanceReviewsByEmployee.invalidate({
        employeeId: employeeId ?? "",
      });
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const [scores, setScores] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(COMPETENCY_KEYS.map((k) => [k, 3]))
  );
  const [compComments, setCompComments] = React.useState<Record<string, string>>(
    () => Object.fromEntries(COMPETENCY_KEYS.map((k) => [k, ""]))
  );
  const [recommendation, setRecommendation] =
    React.useState<PerformanceRecommendation>("CONFIRM");
  const [managerComments, setManagerComments] = React.useState("<p></p>");

  React.useEffect(() => {
    if (!r) return;
    setScores(parseScores(r.scores));
    setCompComments(parseComments(r.competencyComments));
    if (r.recommendation) setRecommendation(r.recommendation);
    setManagerComments(r.managerComments ?? "<p></p>");
  }, [r]);

  const managerLocked = !!r?.managerSubmittedAt;
  const fullyLocked = r?.status === "COMPLETE";
  const overall = averageScore(scores);

  const previousForPanel = React.useMemo(() => {
    if (!priorReviews || !r) return [];
    return priorReviews
      .filter((x) => x.id !== r.id)
      .filter((x) => x.type !== PerformanceReviewType.APPRAISAL)
      .slice(0, 5);
  }, [priorReviews, r]);

  const goalsPanel = React.useMemo(
    () => (employeeGoals ?? []).slice(0, 5),
    [employeeGoals]
  );

  if (!id) {
    return (
      <div className="text-sm text-muted-foreground">Invalid review.</div>
    );
  }

  if (isLoading || !r) {
    return (
      <div className="text-sm text-muted-foreground" aria-busy="true">
        Loading review…
      </div>
    );
  }

  const isProbation = r.type !== PerformanceReviewType.APPRAISAL;
  const title = isProbation ? "Probation review" : "Appraisal review";

  const statusBadgeClassName = (() => {
    switch (r.status) {
      case "SCHEDULED":
        return "border-transparent bg-[#E8F5E9] text-[#2E7D32]";
      case "IN_PROGRESS":
        return "border-transparent bg-[#FEF3C7] text-[#92400E]";
      case "COMPLETE":
        return "border-transparent bg-[#D1FAE5] text-[#065F46]";
      default:
        return "";
    }
  })();

  const initials = `${r.employee.firstName[0] ?? ""}${r.employee.lastName[0] ?? ""}`;

  function buildPayload(submit: boolean) {
    return {
      id,
      scores,
      competencyComments: compComments,
      recommendation: submit ? recommendation : undefined,
      managerComments,
      submit,
    };
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/performance/probation"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "font-semibold mb-2 -ml-2 inline-flex"
          )}
        >
          ← Back
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-wrap items-start gap-4">
            <Avatar className="size-14">
              {r.employee.avatarUrl ? (
                <AvatarImage src={r.employee.avatarUrl} alt="" />
              ) : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {r.employee.firstName} {r.employee.lastName}
              </h1>
              <p className="text-sm text-muted-foreground">
                {isProbation ? probationTypeLabel(r.type) : title} ·{" "}
                {format(r.periodStart, "d MMM yyyy")} –{" "}
                {format(r.periodEnd, "d MMM yyyy")}
              </p>
              {r.reviewer.employee ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Reviewer: {r.reviewer.employee.firstName}{" "}
                  {r.reviewer.employee.lastName}
                </p>
              ) : null}
            </div>
          </div>
          <Badge className={cn("w-fit font-normal", statusBadgeClassName)}>
            {r.status.replace(/_/g, " ")}
          </Badge>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="min-w-0 space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-medium">Competency ratings</h2>
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-8">
              <OverallScoreRing score={overall} />
              <div className="text-center sm:text-left">
                <p className="text-sm font-medium">Overall score</p>
                <p className="text-xs text-muted-foreground">
                  Average of all four competencies
                </p>
              </div>
            </div>
            <div className="space-y-4">
              {PROBATION_COMPETENCIES.map((c) => (
                <CompetencyRating
                  key={c.key}
                  idPrefix={`mgr-${c.key}`}
                  label={c.label}
                  description={c.description}
                  value={scores[c.key] ?? 3}
                  onChange={(v) =>
                    setScores((s) => ({ ...s, [c.key]: v }))
                  }
                  comment={compComments[c.key] ?? ""}
                  onCommentChange={(v) =>
                    setCompComments((x) => ({ ...x, [c.key]: v }))
                  }
                  disabled={managerLocked || fullyLocked}
                />
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Recommendation</h2>
            <fieldset
              disabled={managerLocked || fullyLocked}
              className="space-y-3"
            >
              <legend className="sr-only">Recommendation</legend>
              {REC_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition-colors",
                    recommendation === opt.value
                      ? cn(opt.ring, "bg-[#F8FAFC]")
                      : "border-border"
                  )}
                >
                  <input
                    type="radio"
                    name="rec"
                    value={opt.value}
                    checked={recommendation === opt.value}
                    onChange={() => setRecommendation(opt.value)}
                    className="mt-1 size-4 accent-[#2E7D32]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn("size-2 shrink-0 rounded-full", opt.dot)}
                        aria-hidden
                      />
                      <span className={cn("text-sm font-medium", opt.accent)}>
                        {opt.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opt.description}
                    </p>
                  </div>
                </label>
              ))}
            </fieldset>
          </section>

          <section className="space-y-2">
            <Label className="text-base font-medium">Manager comments</Label>
            <p className="text-xs text-muted-foreground">
              Required before submission (use the editor below).
            </p>
            <RichTextEditor
              value={managerComments}
              onChange={setManagerComments}
              placeholder="Summary, examples, and next steps…"
              disabled={managerLocked || fullyLocked}
            />
          </section>

          <section className="space-y-3 rounded-xl border border-border bg-[#F8FAFC] p-5 dark:bg-muted/30">
            <h2 className="text-lg font-medium">Employee response</h2>
            {!r.managerSubmittedAt ? (
              <p className="text-sm text-muted-foreground">
                This section becomes available after the manager submits the review.
                The employee completes their response in{" "}
                <Link href="/me/performance" className="text-primary underline">
                  My performance
                </Link>
                .
              </p>
            ) : r.employeeSubmittedAt ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Submitted {format(r.employeeSubmittedAt, "d MMM yyyy HH:mm")}{" "}
                  · read-only
                </p>
                <Textarea
                  readOnly
                  value={responsePlain(r.employeeResponse)}
                  className="min-h-[120px] resize-none bg-background text-sm"
                />
              </div>
            ) : (
              <p className="text-sm text-amber-800">
                Awaiting employee response (not yet submitted).
              </p>
            )}
          </section>

          {!managerLocked && !fullyLocked ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                isDisabled={save.isPending}
                onClick={() => save.mutate(buildPayload(false))}
              >
                Save draft
              </Button>
              <Button
                type="button"
                isDisabled={save.isPending}
                onClick={() => save.mutate(buildPayload(true))}
              >
                Submit review
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Manager section is locked after submit.
            </p>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <h3 className="text-sm font-semibold">Employee</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd>{r.employee.email}</dd>
              </div>
              {r.employee.jobTitle ? (
                <div>
                  <dt className="text-xs text-muted-foreground">Role</dt>
                  <dd>{r.employee.jobTitle}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-muted-foreground">Department</dt>
                <dd>{r.employee.department.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Start date</dt>
                <dd>{format(r.employee.startDate, "d MMM yyyy")}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <h3 className="text-sm font-semibold">Previous reviews</h3>
            {previousForPanel.length ? (
              <ul className="mt-3 space-y-3 text-sm">
                {previousForPanel.map((pr) => (
                  <li
                    key={pr.id}
                    className="border-b border-border pb-3 last:border-0 last:pb-0"
                  >
                    <p className="font-medium">
                      {probationTypeLabel(pr.type)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Due {format(pr.periodEnd, "d MMM yyyy")}
                    </p>
                    <p className="mt-1 tabular-nums">
                      Score {Number(pr.overallScore).toFixed(1)} / 5
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                No earlier probation reviews on file.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <h3 className="text-sm font-semibold">Goals (recent)</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Latest goals for this employee — align with prior review actions
              where applicable.
            </p>
            {goalsPanel.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {goalsPanel.map((g) => (
                  <li key={g.id} className="rounded-md bg-muted/50 px-3 py-2">
                    <p className="font-medium leading-snug">{g.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {g.progress}% · {g.status.replace(/_/g, " ")}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">No goals yet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
