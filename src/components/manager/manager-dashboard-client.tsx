"use client";

import * as React from "react";
import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
import {
  CalendarDays,
  ClipboardList,
  FileText,
  UserMinus,
  Users,
} from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

const MAX_AVATARS = 3;

export function ManagerDashboardClient() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.manager.dashboard.useQuery();

  const [action, setAction] = React.useState<
    null | { type: "approve" | "reject"; id: string }
  >(null);
  const [comment, setComment] = React.useState("");

  const approve = trpc.leave.approveTeamLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Leave approved");
      setAction(null);
      setComment("");
      void utils.manager.dashboard.invalidate();
      void utils.leave.listTeamPendingLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const reject = trpc.leave.rejectTeamLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Leave rejected");
      setAction(null);
      setComment("");
      void utils.manager.dashboard.invalidate();
      void utils.leave.listTeamPendingLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!data.hasEmployeeRecord) {
    return (
      <Card>
        <CardBody className="pt-6 text-sm text-muted-foreground">
          Your account is not linked to an employee record, so team metrics are
          unavailable. Ask HR to link your profile if you should manage a team.
        </CardBody>
      </Card>
    );
  }

  const kpis = [
    {
      label: "My team size",
      value: data.teamSize,
      icon: Users,
      hint: "Active direct reports",
    },
    {
      label: "Pending approvals",
      value: data.pendingApprovals,
      icon: ClipboardList,
      hint: "Leave awaiting action",
    },
    {
      label: "Team on leave today",
      value: data.onLeaveToday,
      icon: UserMinus,
      hint: "Approved leave overlapping today",
    },
    {
      label: "Upcoming probation reviews",
      value: data.upcomingProbationReviews14d,
      icon: FileText,
      hint: "Due in the next 14 days",
    },
  ];

  function submitAction() {
    if (!action) return;
    const c = comment.trim() || undefined;
    if (action.type === "approve") {
      approve.mutate({ id: action.id, comment: c });
    } else {
      reject.mutate({ id: action.id, comment: c });
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="My team"
        description="Overview of your direct reports and approvals."
      />

      <div className="grid grid-cols-2 items-stretch gap-4 md:grid-cols-4">
        {kpis.map((k) => (
          <Card
            key={k.label}
            className="border-border shadow-sm transition-shadow hover:shadow-md"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <h3 className="text-sm font-medium text-muted-foreground font-semibold leading-tight tracking-tight">
                {k.label}
              </h3>
              <k.icon
                className="h-[18px] w-[18px] shrink-0 text-gray-400"
                aria-hidden
              />
            </CardHeader>
            <CardBody>
              <div className="text-2xl font-semibold tabular-nums">
                {k.value}
              </div>
              <p className="text-xs text-gray-500">{k.hint}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      <Card className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <CardHeader className="p-0">
          <h3 className="flex items-center gap-2 text-base font-semibold font-semibold leading-tight tracking-tight">
            <CalendarDays className="h-4 w-4" aria-hidden />
            Team availability this week
          </h3>
          <p className="text-sm text-muted-foreground">
            Approved leave only. Week starts Monday.
          </p>
        </CardHeader>
        <CardBody className="overflow-x-auto p-0 pt-4">
          {data.teamMembers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No direct reports.</p>
          ) : (
            <div className="grid min-w-[640px] grid-cols-7 gap-2">
              {data.teamAvailabilityColumns.map((col) => (
                <div
                  key={col.dateKey}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-lg border border-border",
                    col.isWeekend && "bg-gray-50"
                  )}
                >
                  <div
                    className={cn(
                      "px-2 py-2 text-center text-xs font-semibold",
                      col.isToday && "bg-[#E8F5E9] text-[#2E7D32]",
                      !col.isToday &&
                        (col.isWeekend
                          ? "text-muted-foreground"
                          : "text-foreground")
                    )}
                  >
                    <div>{col.dayLabel}</div>
                    <div
                      className={cn(
                        "text-xs font-normal text-gray-500",
                        col.isToday && "text-[#2E7D32]/90"
                      )}
                    >
                      {col.dateLabel}
                    </div>
                  </div>
                  <div
                    className={cn(
                      "flex min-h-[72px] flex-wrap justify-center gap-1 p-2",
                      col.isWeekend && "bg-gray-50"
                    )}
                  >
                    {col.membersOnLeave.length === 0 ? (
                      <span className="self-center text-[11px] text-gray-300">
                        —
                      </span>
                    ) : (
                      <>
                        {col.membersOnLeave.slice(0, MAX_AVATARS).map((m) => (
                          <Avatar
                            key={m.id}
                            className="h-8 w-8 border border-border"
                            title={`${m.firstName} ${m.lastName}`}
                          >
                            <AvatarImage src={m.avatarUrl ?? undefined} />
                            <AvatarFallback className="text-[10px]">
                              {m.firstName[0]}
                              {m.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                        ))}
                        {col.membersOnLeave.length > MAX_AVATARS ? (
                          <div
                            className="flex h-8 min-w-8 items-center justify-center rounded-full border border-dashed border-border bg-muted/50 px-1.5 text-[10px] font-medium text-muted-foreground"
                            title={col.membersOnLeave
                              .slice(MAX_AVATARS)
                              .map((x) => `${x.firstName} ${x.lastName}`)
                              .join(", ")}
                          >
                            +{col.membersOnLeave.length - MAX_AVATARS}
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <h3 className="text-base font-semibold font-semibold leading-tight tracking-tight">
            Pending approvals
          </h3>
          <Link
            href="/manager/approvals"
            className={cn(
              buttonVariants({ variant: "outline", size: "md" }),
              "font-semibold h-8 px-3 text-sm"
            )}
          >
            Open approvals
          </Link>
        </CardHeader>
        <CardBody>
          {data.pendingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No pending approvals — all caught up!
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {data.pendingRequests.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:flex-wrap sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarImage src={r.employee.avatarUrl ?? undefined} />
                      <AvatarFallback>
                        {r.employee.firstName[0]}
                        {r.employee.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-medium leading-tight">
                        {r.employee.firstName} {r.employee.lastName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: r.leaveType.colorHex,
                            }}
                            aria-hidden
                          />
                          {r.leaveType.name}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <span>
                          {format(r.startDate, "d MMM")} –{" "}
                          {format(r.endDate, "d MMM yyyy")}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {Number(r.workingDays)} working day
                        {Number(r.workingDays) === 1 ? "" : "s"} · Submitted{" "}
                        {formatDistanceToNow(r.createdAt, {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button
                      type="button"
                      className="h-8 bg-green-600 px-3 text-sm text-white hover:bg-green-700"
                      onClick={() => {
                        setComment("");
                        setAction({ type: "approve", id: r.id });
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      type="button"
                      className="h-8 bg-red-600 px-3 text-sm text-white hover:bg-red-700"
                      onClick={() => {
                        setComment("");
                        setAction({ type: "reject", id: r.id });
                      }}
                    >
                      Reject
                    </Button>
                    <Link
                      href={`/manager/approvals?focus=${r.id}`}
                      scroll={false}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "md" }),
                        "font-semibold h-8 px-3 text-sm text-gray-600"
                      )}
                    >
                      View
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-base font-semibold font-semibold leading-tight tracking-tight">
            Recent team activity
          </h3>
          <p className="text-sm text-muted-foreground">
            Latest changes involving your direct reports.
          </p>
        </CardHeader>
        <CardBody>
          {data.recentTeamActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recent activity.</p>
          ) : (
            <ul className="space-y-3">
              {data.recentTeamActivity.map((row) => (
                <li
                  key={row.id}
                  className="flex gap-3 border-l-2 border-transparent py-1 pl-3 text-sm transition-colors hover:border-green-300"
                >
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage
                      src={
                        row.subject?.avatarUrl ??
                        row.actor.avatarUrl ??
                        undefined
                      }
                    />
                    <AvatarFallback className="text-xs">
                      {(row.subject?.firstName ?? row.actor.firstName)?.[0] ??
                        "?"}
                      {(row.subject?.lastName ?? row.actor.lastName)?.[0] ?? ""}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-medium leading-snug">{row.summary}</p>
                    <p className="text-xs text-gray-400">
                      {formatDistanceToNow(row.createdAt, { addSuffix: true })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Dialog
        open={action !== null}
        onOpenChange={(o) => {
          if (!o) {
            setAction(null);
            setComment("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action?.type === "approve" ? "Approve leave" : "Reject leave"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="mgr-dash-comment">Comment (optional)</Label>
            <Textarea
              id="mgr-dash-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Add a note for the employee…"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAction(null);
                setComment("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={approve.isPending || reject.isPending}
              variant="primary"
              className={
                action?.type === "approve"
                  ? "bg-green-600 text-white hover:bg-green-700"
                  : action?.type === "reject"
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : undefined
              }
              onClick={() => submitAction()}
            >
              {action?.type === "approve" ? "Confirm approve" : "Confirm reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
