"use client";

import * as React from "react";
import { format } from "date-fns";
import { PipelineStage } from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STEPS: { stage: PipelineStage; label: string }[] = [
  { stage: PipelineStage.APPLIED, label: "Applied" },
  { stage: PipelineStage.SCREENING, label: "Screening" },
  { stage: PipelineStage.INTERVIEW, label: "Interview" },
  { stage: PipelineStage.OFFER, label: "Offer" },
  { stage: PipelineStage.HIRED, label: "Hired" },
];

function stepIndex(stage: PipelineStage): number {
  if (stage === PipelineStage.REJECTED) return -1;
  const i = STEPS.findIndex((s) => s.stage === stage);
  return i >= 0 ? i : 0;
}

export function CandidateApplicationStatusClient({
  applicationId,
}: {
  applicationId?: string;
}) {
  const { data, isLoading, error } = trpc.candidates.applicationStatus.useQuery(
    { applicationId: applicationId! },
    { enabled: Boolean(applicationId) }
  );

  if (!applicationId) {
    return (
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Application status</h3>
        </CardHeader>
        <CardBody className="space-y-2 text-sm text-muted-foreground">
          <p>
            Add your application reference to the URL to see progress, for
            example{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              /apply/status?id=…
            </code>
          </p>
          <p>Check back for updates.</p>
        </CardBody>
      </Card>
    );
  }

  if (isLoading) {
    return <Skeleton className="h-48 w-full rounded-xl" />;
  }

  if (error || !data) {
    return (
      <Card>
        <CardBody className="pt-6 text-sm text-destructive">
          {error?.message ?? "Application not found."}
        </CardBody>
      </Card>
    );
  }

  const rejected = data.stage === PipelineStage.REJECTED;
  const idx = stepIndex(data.stage);

  return (
    <Card>
      <CardHeader>
        <h3 className="text-lg font-semibold leading-none tracking-tight">Application status</h3>
        <p className="text-sm text-muted-foreground">
          Last updated {format(data.updatedAt, "d MMM yyyy")}
        </p>
      </CardHeader>
      <CardBody className="space-y-6">
        {rejected ? (
          <p className="text-sm font-medium text-destructive">
            This application is no longer active.
          </p>
        ) : (
          <ol className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            {STEPS.map((s, i) => {
              const complete = i < idx;
              const current = i === idx;
              return (
                <li
                  key={s.stage}
                  className="flex flex-1 flex-col items-center gap-1 text-center"
                >
                  <div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold",
                      complete && "bg-emerald-600 text-white",
                      current &&
                        !complete &&
                        "bg-[#4CAF50] text-white ring-4 ring-[#E8F5E9]",
                      !complete && !current && "bg-muted text-muted-foreground"
                    )}
                  >
                    {i + 1}
                  </div>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      current ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        <p className="text-sm text-muted-foreground">Check back for updates.</p>
      </CardBody>
    </Card>
  );
}
