"use client";

import * as React from "react";
import {
  Calendar,
  dateFnsLocalizer,
  Views,
  type View,
  type Event as RbcEvent,
} from "react-big-calendar";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  format,
  getDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { enUS } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { useCalendarEvents, useMyCalendarEvents } from "@/hooks/useCalendarEvents";
import { useLeaveTypes, useLeaveTypesVisible } from "@/hooks/useLeaveTypes";
import { useDepartments } from "@/hooks/useDepartments";
import { contrastTextOnHex } from "@/lib/calendar-colors";
import { Button } from "@/components/ui/button";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";

const locales = { "en-US": enUS };

const localizer = dateFnsLocalizer({
  format,
  startOfWeek: (date: Date) => startOfWeek(date, { locale: enUS }),
  getDay,
  locales,
});

type LeaveResource = {
  kind: "leave";
  status: string;
  workingDays: number;
  leaveType: { name: string; colorHex: string };
  employee: {
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  approverName: string;
};

type HolidayResource = { kind: "holiday" };

type CalEvent = RbcEvent & {
  resource?: LeaveResource | HolidayResource;
};

function navigateDate(view: View, date: Date, dir: "prev" | "next" | "today") {
  if (dir === "today") return new Date();
  const m = dir === "prev" ? -1 : 1;
  if (view === Views.MONTH) return addMonths(date, m);
  return addWeeks(date, m);
}

export type TeamCalendarScope = "team" | "employee";

export type TeamCalendarClientProps = {
  /** `team` = admin team calendar; `employee` = current user's leave only. */
  scope?: TeamCalendarScope;
};

export function TeamCalendarClient({
  scope = "team",
}: TeamCalendarClientProps) {
  const isTeam = scope === "team";
  const [currentDate, setCurrentDate] = React.useState(() => new Date());
  const [view, setView] = React.useState<View>(Views.MONTH);
  const [range, setRange] = React.useState({
    start: startOfMonth(new Date()),
    end: endOfMonth(new Date()),
  });

  const [departmentId, setDepartmentId] = React.useState<string>("all");
  /** "all" or a single leave type id */
  const [leaveTypeFilter, setLeaveTypeFilter] = React.useState<string>("all");

  const { data: departments } = useDepartments({ enabled: isTeam });
  const { data: leaveTypesAdmin } = useLeaveTypes({ enabled: isTeam });
  const { data: leaveTypesEmployee } = useLeaveTypesVisible({
    enabled: !isTeam,
  });
  const leaveTypes = isTeam ? leaveTypesAdmin : leaveTypesEmployee;

  const teamCalendarQuery = useCalendarEvents(
    {
      rangeStart: range.start,
      rangeEnd: range.end,
      departmentId: departmentId === "all" ? undefined : departmentId,
      leaveTypeIds:
        leaveTypeFilter === "all" ? undefined : [leaveTypeFilter],
    },
    { enabled: isTeam }
  );

  const myCalendarQuery = useMyCalendarEvents(
    {
      rangeStart: range.start,
      rangeEnd: range.end,
      leaveTypeIds:
        leaveTypeFilter === "all" ? undefined : [leaveTypeFilter],
    },
    { enabled: !isTeam }
  );

  const data = isTeam ? teamCalendarQuery.data : myCalendarQuery.data;
  const isLoading = isTeam
    ? teamCalendarQuery.isLoading
    : myCalendarQuery.isLoading;

  const events = React.useMemo((): CalEvent[] => {
    if (!data) return [];
    const leave: CalEvent[] = data.leaveEvents.map((e) => ({
      id: e.id,
      title: e.title,
      start: startOfDay(new Date(e.start)),
      end: addDays(startOfDay(new Date(e.end)), 1),
      allDay: true,
      resource: {
        kind: "leave",
        status: e.status,
        workingDays: e.workingDays,
        leaveType: e.leaveType,
        employee: e.employee,
        approverName: e.approverName,
      },
    }));
    const hol: CalEvent[] = data.holidayEvents.map((e) => ({
      id: e.id,
      title: e.title,
      start: startOfDay(new Date(e.start)),
      end: addDays(startOfDay(new Date(e.end)), 1),
      allDay: true,
      resource: { kind: "holiday" },
    }));
    return [...hol, ...leave];
  }, [data]);

  const [selected, setSelected] = React.useState<CalEvent | null>(null);

  const eventPropGetter = React.useCallback((event: CalEvent) => {
    const res = event.resource;
    if (res?.kind === "holiday") {
      return {
        style: {
          backgroundColor: "#E5E7EB",
          color: "#374151",
          borderRadius: 4,
          border: "none",
          fontSize: 12,
          pointerEvents: "none" as const,
        },
      };
    }
    if (res?.kind === "leave") {
      const bg = res.leaveType.colorHex;
      const pending = res.status === "PENDING";
      return {
        style: {
          backgroundColor: bg,
          color: contrastTextOnHex(bg),
          borderRadius: 4,
          border: "none",
          fontSize: 11,
          fontWeight: 500,
          opacity: pending ? 0.72 : 1,
        },
      };
    }
    return {};
  }, []);

  const onRangeChange = React.useCallback(
    (r: Date[] | { start: Date; end: Date }) => {
      if (Array.isArray(r)) {
        if (r.length > 0) {
          const start = r[0];
          const end = r[r.length - 1];
          setRange({ start, end });
        }
      } else if (r?.start && r?.end) {
        setRange({ start: r.start, end: r.end });
      }
    },
    []
  );

  const dayPropGetter = React.useCallback(
    (date: Date) => {
      const dow = getDay(date);
      const isWeekend = dow === 0 || dow === 6;
      const outsideMonth =
        view === Views.MONTH && !isSameMonth(date, currentDate);
      return {
        style: isWeekend
          ? { backgroundColor: "rgba(249, 250, 251, 0.5)" }
          : undefined,
        className: outsideMonth ? "rbc-calendar-muted-day" : undefined,
      };
    },
    [view, currentDate]
  );

  const emptyHint = isTeam
    ? "No leave events in this period"
    : "No leave booked in this period";

  return (
    <div className="space-y-4">
      <PageHeader
        title={isTeam ? "Team calendar" : "My calendar"}
        description={
          isTeam
            ? "Approved leave and public holidays."
            : "Your approved and pending leave, plus company holidays. Pending requests appear slightly faded."
        }
      />

      <div className="mb-4 flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex overflow-hidden rounded-lg border border-gray-200"
          role="group"
          aria-label="Calendar view"
        >
          {([Views.MONTH, Views.WEEK, Views.AGENDA] as const).map((v) => (
            <Button
              key={v}
              type="button"
              variant="ghost"
              className={cn(
                "h-auto rounded-none border-r border-gray-200 px-4 py-1.5 text-sm last:border-r-0",
                view === v
                  ? "bg-green-600 text-white hover:bg-green-600 hover:text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50"
              )}
              onClick={() => setView(v)}
            >
              {v === Views.MONTH ? "Month" : v === Views.WEEK ? "Week" : "Agenda"}
            </Button>
          ))}
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded hover:bg-gray-100"
            aria-label="Previous period"
            onClick={() =>
              setCurrentDate((d) => navigateDate(view, d, "prev"))
            }
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-[10rem] text-center text-base font-medium text-gray-900">
            {format(currentDate, "MMMM yyyy")}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded hover:bg-gray-100"
            aria-label="Next period"
            onClick={() =>
              setCurrentDate((d) => navigateDate(view, d, "next"))
            }
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="flex justify-center lg:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3 text-sm"
            onClick={() =>
              setCurrentDate((d) => navigateDate(view, d, "today"))
            }
          >
            Today
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        {isTeam ? (
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger className="h-9 w-44 border-gray-200">
              <SelectValue placeholder="All departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {(departments ?? []).map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Select value={leaveTypeFilter} onValueChange={setLeaveTypeFilter}>
          <SelectTrigger className="h-9 w-56 border-gray-200">
            <SelectValue placeholder="Leave type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All leave types</SelectItem>
            {(leaveTypes ?? []).map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="team-calendar-rbc relative min-h-[560px] overflow-x-auto rounded-xl border border-border bg-white p-2 shadow-sm dark:bg-card">
        {isLoading ? (
          <div className="flex h-[560px] flex-col gap-2 p-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-9 w-full rounded-md bg-muted"
              />
            ))}
          </div>
        ) : (
          <>
            <Calendar
              localizer={localizer}
              culture="en-US"
              events={events}
              startAccessor="start"
              endAccessor="end"
              view={view}
              views={[Views.MONTH, Views.WEEK, Views.AGENDA]}
              date={currentDate}
              onNavigate={setCurrentDate}
              onView={setView}
              onRangeChange={onRangeChange}
              eventPropGetter={eventPropGetter}
              dayPropGetter={dayPropGetter}
              onSelectEvent={(ev: CalEvent) => {
                const r = ev.resource;
                if (r?.kind === "holiday") return;
                setSelected(ev);
              }}
              toolbar={false}
              style={{ height: 560 }}
            />
            {!isLoading && events.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/40">
                <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
                  <CalendarDays className="size-4" aria-hidden />
                  {emptyHint}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      <Dialog
        open={!!selected && selected.resource?.kind === "leave"}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isTeam ? "Leave details" : "Your leave"}
            </DialogTitle>
          </DialogHeader>
          {selected?.resource?.kind === "leave" ? (
            <div className="flex gap-3">
              <Avatar className="size-12">
                <AvatarImage
                  src={selected.resource.employee.avatarUrl ?? undefined}
                  alt=""
                />
                <AvatarFallback>
                  {selected.resource.employee.firstName[0]}
                  {selected.resource.employee.lastName[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-medium leading-tight">
                  {selected.resource.employee.firstName}{" "}
                  {selected.resource.employee.lastName}
                </p>
                <Badge
                  className={cn("border-0 font-medium")}
                  style={{
                    backgroundColor: selected.resource.leaveType.colorHex,
                    color: contrastTextOnHex(
                      selected.resource.leaveType.colorHex
                    ),
                  }}
                >
                  {selected.resource.leaveType.name}
                </Badge>
                <p className="text-sm text-muted-foreground">
                  {selected.resource.workingDays} working day
                  {selected.resource.workingDays === 1 ? "" : "s"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selected.start && selected.end
                    ? `${format(selected.start, "d MMM")} – ${format(
                        addDays(selected.end, -1),
                        "d MMM yyyy"
                      )}`
                    : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  Approved by: {selected.resource.approverName}
                </p>
                <p className="text-xs text-muted-foreground">
                  Status: {selected.resource.status}
                </p>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
