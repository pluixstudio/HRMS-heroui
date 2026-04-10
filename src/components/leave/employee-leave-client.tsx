"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, formatDistanceToNow, isSaturday, isSunday } from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import type { LeaveRequestStatus } from "@prisma/client";
import { Upload } from "lucide-react";
import { useLeaveBalance } from "@/hooks/useLeave";
import { trpc } from "@/lib/trpc/react";
import { calculateWorkingDays, startOfDay } from "@/lib/calculate-working-days";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type MyRow = RouterOutputs["leave"]["listMyLeaveRequests"][number];

const formSchema = z.object({
  leaveTypeId: z
    .string()
    .min(1, "Select a leave type")
    .pipe(z.string().uuid()),
  reason: z.string().max(5000).optional(),
});

type FormValues = z.infer<typeof formSchema>;

function statusBadgeClass(s: LeaveRequestStatus) {
  switch (s) {
    case "PENDING":
      return "border-transparent bg-[#FEF3C7] text-[#92400E]";
    case "APPROVED":
      return "border-transparent bg-[#D1FAE5] text-[#065F46]";
    case "REJECTED":
      return "border-transparent bg-[#FEE2E2] text-[#991B1B]";
    case "CANCELLED":
    default:
      return "border-transparent bg-[#F3F4F6] text-[#6B7280]";
  }
}

export function EmployeeLeaveClient() {
  const { data: balanceData, isLoading: balLoading } = useLeaveBalance();
  const utils = trpc.useUtils();
  const { data: history, isLoading: histLoading } =
    trpc.leave.listMyLeaveRequests.useQuery();

  const holidaySet = React.useMemo(
    () => new Set(balanceData?.holidayKeys ?? []),
    [balanceData?.holidayKeys]
  );

  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [certUrl, setCertUrl] = React.useState<string | null>(null);
  const [certName, setCertName] = React.useState("");
  const [cancelId, setCancelId] = React.useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { leaveTypeId: "", reason: "" },
  });

  const leaveTypeId = form.watch("leaveTypeId");
  const selectedBalance = balanceData?.balances.find(
    (b) => b.leaveTypeId === leaveTypeId
  );

  const workingDays =
    startDate && endDate
      ? calculateWorkingDays(startDate, endDate, holidaySet)
      : 0;

  const endpointError = React.useMemo(() => {
    if (!startDate || !endDate) return null;
    const fmt = (d: Date) => format(startOfDay(d), "yyyy-MM-dd");
    const s = startOfDay(startDate);
    const e = startOfDay(endDate);
    if (e < s) return "End date must be on or after start date.";
    if (isSaturday(s) || isSunday(s) || holidaySet.has(fmt(s))) {
      return "Start date cannot be a weekend or public holiday.";
    }
    if (isSaturday(e) || isSunday(e) || holidaySet.has(fmt(e))) {
      return "End date cannot be a weekend or public holiday.";
    }
    return null;
  }, [startDate, endDate, holidaySet]);

  const remainingAfter =
    selectedBalance != null
      ? selectedBalance.remaining - workingDays
      : null;

  const certRequired =
    !!selectedBalance?.requiresCert && workingDays > 3;

  const insufficient =
    selectedBalance != null && workingDays > selectedBalance.remaining;

  const createReq = trpc.leave.createMyLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Leave request submitted");
      form.reset({ leaveTypeId: "", reason: "" });
      setStartDate(undefined);
      setEndDate(undefined);
      setCertUrl(null);
      setCertName("");
      void utils.leave.getMyLeaveBalance.invalidate();
      void utils.leave.listMyLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const cancelReq = trpc.leave.cancelMyLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Request cancelled");
      setCancelId(null);
      void utils.leave.getMyLeaveBalance.invalidate();
      void utils.leave.listMyLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  function onCertChange(f: File | null) {
    if (!f) {
      setCertUrl(null);
      setCertName("");
      return;
    }
    setCertName(f.name);
    const reader = new FileReader();
    reader.onload = () => {
      const r = reader.result;
      if (typeof r === "string") setCertUrl(r);
    };
    reader.readAsDataURL(f);
  }

  function onSubmit(values: FormValues) {
    if (!startDate || !endDate) {
      toast.error("Choose start and end dates");
      return;
    }
    if (endpointError) {
      toast.error(endpointError);
      return;
    }
    if (workingDays <= 0) {
      toast.error("No working days in range");
      return;
    }
    if (insufficient) {
      toast.error("Insufficient balance");
      return;
    }
    if (certRequired && !certUrl) {
      toast.error("Medical certificate required for this duration");
      return;
    }
    createReq.mutate({
      leaveTypeId: values.leaveTypeId,
      startDate: startOfDay(startDate),
      endDate: startOfDay(endDate),
      reason: values.reason || undefined,
      certUrl: certUrl ?? undefined,
    });
  }

  const dateDisabled = React.useCallback(
    (d: Date) => {
      const key = format(startOfDay(d), "yyyy-MM-dd");
      return isSaturday(d) || isSunday(d) || holidaySet.has(key);
    },
    [holidaySet]
  );

  return (
    <div className="min-w-0 space-y-8 p-6">
      <PageHeader
        title="Leave"
        description="Request time off and view your balance."
      />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Your balances</h2>
        {balLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(balanceData?.balances ?? []).map((b) => {
              const pct =
                b.total > 0
                  ? Math.min(100, Math.round((b.remaining / b.total) * 100))
                  : 0;
              const lowBalance =
                b.total > 0 && b.remaining / b.total < 0.2;
              return (
                <Card
                  key={b.leaveTypeId}
                  className={cn(
                    "rounded-xl border bg-white shadow-sm dark:bg-card",
                    lowBalance
                      ? "border-red-200 ring-1 ring-red-100"
                      : "border-border"
                  )}
                >
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: b.colorHex }}
                        aria-hidden
                      />
                      <span className="text-sm font-medium text-foreground">
                        {b.name}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: lowBalance ? "#DC2626" : b.colorHex,
                        }}
                      />
                    </div>
                    <p
                      className={cn(
                        "text-sm",
                        lowBalance
                          ? "font-medium text-red-700"
                          : "text-muted-foreground"
                      )}
                    >
                      {b.remaining} of {b.total} days remaining
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Used {b.used} ·{" "}
                      <span
                        className={
                          b.pending > 0 ? "text-amber-600" : undefined
                        }
                      >
                        {b.pending} pending
                      </span>
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <Tabs defaultValue="request" className="space-y-6">
        <TabsList className="grid h-auto w-full max-w-md grid-cols-2 gap-0 rounded-none border-0 bg-transparent p-0 md:inline-flex md:w-auto">
          <TabsTrigger
            value="request"
            className="rounded-none border-b-2 border-transparent pb-2 pt-1 text-gray-500 shadow-none data-[state=active]:border-blue-600 data-[state=active]:font-medium data-[state=active]:text-blue-600 data-[state=active]:shadow-none"
          >
            Request leave
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="rounded-none border-b-2 border-transparent pb-2 pt-1 text-gray-500 shadow-none hover:text-gray-700 data-[state=active]:border-blue-600 data-[state=active]:font-medium data-[state=active]:text-blue-600 data-[state=active]:shadow-none"
          >
            My leave history
          </TabsTrigger>
        </TabsList>

        <TabsContent value="request" className="mt-0 space-y-4 outline-none">
          <div className="max-md:min-h-[calc(100dvh-14rem)] max-md:rounded-lg max-md:border max-md:border-border max-md:bg-card max-md:p-4 md:border-0 md:p-0">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mx-auto max-w-2xl space-y-4"
          >
            <FormField
              control={form.control}
              name="leaveTypeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Leave type</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(balanceData?.balances ?? []).map((b) => (
                        <SelectItem key={b.leaveTypeId} value={b.leaveTypeId}>
                          {b.name} ({b.remaining} days remaining)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="text-sm font-medium leading-none">
                    Start date
                  </span>
                  <DatePicker
                    value={startDate}
                    onChange={setStartDate}
                    placeholder="Select start"
                    disabledDates={dateDisabled}
                    className="h-9 w-full rounded-lg border border-gray-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <span className="text-sm font-medium leading-none">
                    End date
                  </span>
                  <DatePicker
                    value={endDate}
                    onChange={setEndDate}
                    placeholder="Select end"
                    disabledDates={dateDisabled}
                    className="h-9 w-full rounded-lg border border-gray-200 px-3 text-sm"
                  />
                </div>
              </div>
              {endpointError ? (
                <p className="text-sm text-[#991B1B]" role="alert">
                  {endpointError}
                </p>
              ) : null}
              {startDate && endDate && !endpointError ? (
                <p className="text-sm text-muted-foreground">
                  {workingDays} working day
                  {workingDays === 1 ? "" : "s"} (
                  {format(startDate, "dd MMM")} –{" "}
                  {format(endDate, "dd MMM yyyy")})
                </p>
              ) : null}
            </div>

            {remainingAfter != null &&
            !endpointError &&
            workingDays > 0 &&
            remainingAfter < 3 &&
            remainingAfter >= 0 ? (
              <div
                className="rounded-lg border border-amber-200 bg-[#FEF3C7] px-3 py-2 text-sm text-[#92400E]"
                role="status"
              >
                You will have {remainingAfter} day
                {remainingAfter === 1 ? "" : "s"} remaining after this request.
              </div>
            ) : null}

            {insufficient ? (
              <div
                className="rounded-lg border border-red-200 bg-[#FEE2E2] px-3 py-2 text-sm text-[#991B1B]"
                role="alert"
              >
                Insufficient balance. You have {selectedBalance?.remaining}{" "}
                days remaining for this type.
              </div>
            ) : null}

            {selectedBalance?.requiresCert ? (
              <div className="space-y-2">
                <span className="text-sm font-medium">
                  Medical certificate
                  {certRequired ? " (required)" : " (optional)"}
                </span>
                <p className="text-xs text-muted-foreground">
                  Required when this leave type needs a certificate and the
                  request is longer than 3 working days.
                </p>
                <label
                  htmlFor="leave-medical-cert"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md text-sm focus-within:ring-2 focus-within:ring-[#3B82F6] focus-within:ring-offset-2"
                >
                  <Upload className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="text-primary">Upload file</span>
                  <input
                    id="leave-medical-cert"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(e) =>
                      onCertChange(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
                {certName ? (
                  <p className="text-xs text-muted-foreground">{certName}</p>
                ) : null}
              </div>
            ) : null}

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Notes for your manager"
                      className="min-h-[80px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              className="h-9 rounded-lg bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={
                createReq.isPending ||
                insufficient ||
                !!endpointError ||
                workingDays <= 0 ||
                !leaveTypeId ||
                !startDate ||
                !endDate ||
                (certRequired && !certUrl)
              }
            >
              Submit request
            </Button>
          </form>
        </Form>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-0 outline-none">
        <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          {histLoading || (history && history.length > 0) ? (
          <Table>
            <TableCaption className="sr-only">
              History of your leave requests with type, dates, and status.
            </TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Type
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Dates
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Days
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Submitted
                </TableHead>
                <TableHead className="w-[100px] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {histLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-20" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                history!.map((r: MyRow) => (
                  <TableRow key={r.id} className="hover:bg-[#DBEAFE]/50">
                    <TableCell className="font-medium">
                      {r.leaveType.name}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(r.startDate, "d MMM")} –{" "}
                      {format(r.endDate, "d MMM yyyy")}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {Number(r.workingDays)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          "font-medium",
                          statusBadgeClass(r.status)
                        )}
                      >
                        {r.status.charAt(0) +
                          r.status.slice(1).toLowerCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {formatDistanceToNow(r.createdAt, { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      {r.status === "PENDING" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setCancelId(r.id)}
                        >
                          Cancel
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          ) : (
            <EmptyState
              title="No leave requests yet"
              description="Submit a request from the Request leave tab."
              illustration="inbox"
              className="rounded-none border-0 bg-transparent"
            />
          )}
        </div>
        </TabsContent>
      </Tabs>

      <ConfirmModal
        open={Boolean(cancelId)}
        onOpenChange={(o) => !o && setCancelId(null)}
        title="Cancel this request?"
        description="Pending leave will be released back to your balance."
        confirmLabel="Cancel request"
        danger
        loading={cancelReq.isPending}
        onConfirm={async () => {
          if (!cancelId) return;
          await cancelReq.mutateAsync({ id: cancelId });
          setCancelId(null);
        }}
      />
    </div>
  );
}
