"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { trpc } from "@/lib/trpc/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";

export function ManagerLeaveApprovalsClient({
  focusRequestId,
}: {
  focusRequestId?: string;
}) {
  const utils = trpc.useUtils();
  const { data: rows, isLoading } = trpc.leave.listTeamPendingLeaveRequests.useQuery();
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set());
  const [highlightId, setHighlightId] = React.useState<string | null>(null);

  const [action, setAction] = React.useState<
    null | { type: "approve" | "reject"; id: string }
  >(null);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [comment, setComment] = React.useState("");

  React.useEffect(() => {
    setSelected(new Set());
  }, [rows]);

  React.useEffect(() => {
    if (!focusRequestId || !rows?.length) return;
    const id = focusRequestId.trim();
    if (!rows.some((r) => r.id === id)) return;
    setHighlightId(id);
    const t = window.setTimeout(() => {
      const el = document.getElementById(`leave-req-${id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    const clear = window.setTimeout(() => setHighlightId(null), 4000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, [focusRequestId, rows]);

  const approve = trpc.leave.approveTeamLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Approved");
      setAction(null);
      setComment("");
      void utils.leave.listTeamPendingLeaveRequests.invalidate();
      void utils.manager.dashboard.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const reject = trpc.leave.rejectTeamLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Rejected");
      setAction(null);
      setComment("");
      void utils.leave.listTeamPendingLeaveRequests.invalidate();
      void utils.manager.dashboard.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const bulk = trpc.leave.bulkApproveTeamLeaveRequests.useMutation({
    onSuccess: (r) => {
      toast.success(`Approved ${r.updated} request(s)`);
      setBulkOpen(false);
      setComment("");
      setSelected(new Set());
      void utils.leave.listTeamPendingLeaveRequests.invalidate();
      void utils.manager.dashboard.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const list = rows ?? [];
  const allIds = list.map((r) => r.id);
  const allSelected =
    allIds.length > 0 && allIds.every((id) => selected.has(id));

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(allIds) : new Set());
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave approvals"
        description="Pending requests from your team."
        actions={
          list.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              className="h-9"
              isDisabled={selected.size === 0 || bulk.isPending}
              onClick={() => setBulkOpen(true)}
            >
              Approve selected ({selected.size})
            </Button>
          ) : undefined
        }
      />

      {list.length === 0 ? (
        <EmptyState
          title="Nothing pending"
          description="When your team submits leave, it will show up here."
          illustration="calendar"
        >
          <Link
            href="/manager/dashboard"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "font-semibold inline-flex"
            )}
          >
            Manager home
          </Link>
        </EmptyState>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(c) => toggleAll(c === true)}
              aria-label="Select all"
            />
            <h3 className="text-base font-semibold leading-tight tracking-tight">Pending requests</h3>
          </CardHeader>
          <CardBody className="space-y-0 divide-y divide-border">
            {list.map((r) => (
              <div
                key={r.id}
                id={`leave-req-${r.id}`}
                className={cn(
                  "flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center",
                  highlightId === r.id &&
                    "rounded-lg bg-[#E8F5E9] ring-2 ring-[#4CAF50] ring-offset-2"
                )}
              >
                <div className="flex items-start gap-3 sm:min-w-0 sm:flex-1">
                  <Checkbox
                    checked={selected.has(r.id)}
                    onCheckedChange={(c) => toggleOne(r.id, c === true)}
                    aria-label={`Select ${r.employee.firstName}`}
                    className="mt-1"
                  />
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={r.employee.avatarUrl ?? undefined} />
                    <AvatarFallback>
                      {r.employee.firstName[0]}
                      {r.employee.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {r.employee.firstName} {r.employee.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {r.employee.department.name} · {r.leaveType.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(r.startDate, "d MMM yyyy")} –{" "}
                      {format(r.endDate, "d MMM yyyy")} ·{" "}
                      {Number(r.workingDays)} working days
                    </p>
                    {r.reason ? (
                      <p className="mt-1 text-sm italic text-muted-foreground">
                        &ldquo;{r.reason}&rdquo;
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  <Badge variant="secondary">Pending</Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setComment("");
                      setAction({ type: "reject", id: r.id });
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setComment("");
                      setAction({ type: "approve", id: r.id });
                    }}
                  >
                    Approve
                  </Button>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <Dialog
        open={!!action}
        onOpenChange={(o) => !o && setAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action?.type === "approve" ? "Approve leave" : "Reject leave"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="svc-comment">Comment (optional)</Label>
            <Textarea
              id="svc-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Message to your team member…"
              rows={3}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setAction(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={action?.type === "reject" ? "danger" : "primary"}
              isDisabled={approve.isPending || reject.isPending}
              onClick={() => {
                if (!action) return;
                if (action.type === "approve") {
                  approve.mutate({ id: action.id, comment: comment || undefined });
                } else {
                  reject.mutate({ id: action.id, comment: comment || undefined });
                }
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk approve</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Approve {selected.size} selected request(s). Optional comment is
            stored on each record.
          </p>
          <div className="space-y-2">
            <Label htmlFor="bulk-c">Comment (optional)</Label>
            <Textarea
              id="bulk-c"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={bulk.isPending || selected.size === 0}
              onClick={() =>
                bulk.mutate({
                  ids: [...selected],
                  comment: comment || undefined,
                })
              }
            >
              Approve all selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
