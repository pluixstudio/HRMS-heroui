import {
  addDays,
  eachDayOfInterval,
  endOfDay,
  endOfWeek,
  format,
  isSameDay,
  isWeekend,
  startOfDay,
  startOfWeek,
  subDays,
} from "date-fns";
import {
  AuditAction,
  EmployeeStatus,
  LeaveRequestStatus,
  PerformanceReviewStatus,
  PerformanceReviewType,
} from "@prisma/client";
import { createTRPCRouter, managerProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";

function formatTeamActivityLine(
  action: AuditAction,
  entityType: string,
  actor: { firstName: string | null; lastName: string | null },
  subject?: { firstName: string; lastName: string } | null
): string {
  const actorName =
    actor.firstName && actor.lastName
      ? `${actor.firstName} ${actor.lastName}`
      : "Someone";
  const subj = subject
    ? `${subject.firstName} ${subject.lastName}`
    : null;

  if (entityType === "LeaveRequest") {
    if (action === AuditAction.CREATE && subj) {
      return `${subj} submitted a leave request`;
    }
    if (action === AuditAction.APPROVE && subj) {
      return `${actorName} approved a leave request for ${subj}`;
    }
    if (action === AuditAction.REJECT && subj) {
      return `${actorName} rejected a leave request for ${subj}`;
    }
    if (action === AuditAction.UPDATE && subj) {
      return `${actorName} updated a leave request for ${subj}`;
    }
    return subj
      ? `${actorName} took action on a leave request for ${subj}`
      : `${actorName} took action on a leave request`;
  }

  if (entityType === "PerformanceReview") {
    if (subj) {
      if (action === AuditAction.CREATE) {
        return `${actorName} created a performance review for ${subj}`;
      }
      if (action === AuditAction.UPDATE) {
        return `${actorName} updated a performance review for ${subj}`;
      }
      return `${actorName} recorded activity on a performance review for ${subj}`;
    }
    return `${actorName} took action on a performance review`;
  }

  if (entityType === "Employee") {
    if (subj && action === AuditAction.UPDATE) {
      return `${actorName} updated ${subj}'s employee record`;
    }
    if (subj) {
      return `${actorName} took action on ${subj}'s profile`;
    }
    return `${actorName} ${String(action).toLowerCase()}d an employee record`;
  }

  const act = String(action).toLowerCase().replace(/_/g, " ");
  return `${actorName} ${act} (${entityType.replace(/([A-Z])/g, " $1").trim()})`;
}

type TeamMember = {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
};

async function getManagerTeamContext(userId: string) {
  const me = await prisma.employee.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!me) {
    return null;
  }

  const team = await prisma.employee.findMany({
    where: { managerId: me.id, status: EmployeeStatus.ACTIVE },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const ids = team.map((t) => t.id);
  const teamSize = team.length;

  return { me, team, ids, teamSize };
}

function buildTeamAvailabilityColumns(
  team: TeamMember[],
  teamSize: number,
  approvedLeave: { employeeId: string; startDate: Date; endDate: Date }[],
  today: Date,
  weekStart: Date,
  weekEnd: Date
) {
  function memberOnLeaveOnDay(employeeId: string, day: Date): boolean {
    const d = startOfDay(day);
    return approvedLeave.some((l) => {
      if (l.employeeId !== employeeId) return false;
      const s = startOfDay(l.startDate);
      const e = startOfDay(l.endDate);
      return d >= s && d <= e;
    });
  }

  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
  return days.map((day) => {
    const membersOnLeave = team.filter((m) =>
      teamSize > 0 ? memberOnLeaveOnDay(m.id, day) : false
    );
    return {
      date: day,
      dateKey: format(day, "yyyy-MM-dd"),
      dayLabel: format(day, "EEE"),
      dateLabel: format(day, "d MMM"),
      isWeekend: isWeekend(day),
      isToday: isSameDay(day, today),
      membersOnLeave,
    };
  });
}

export const managerRouter = createTRPCRouter({
  dashboard: managerProcedure.query(async ({ ctx }) => {
    const ctxTeam = await getManagerTeamContext(ctx.user.id);

    if (!ctxTeam) {
      return {
        hasEmployeeRecord: false as const,
        teamSize: 0,
        pendingApprovals: 0,
        onLeaveToday: 0,
        upcomingProbationReviews14d: 0,
        pendingRequests: [] as const,
        teamMembers: [] as const,
        teamAvailabilityColumns: [] as const,
        recentTeamActivity: [] as const,
      };
    }

    const { me, team, ids, teamSize } = ctxTeam;

    const pendingApprovals = await prisma.leaveRequest.count({
      where: {
        status: LeaveRequestStatus.PENDING,
        employeeId: { in: ids },
      },
    });

    const today = startOfDay(new Date());
    const todayEnd = endOfDay(today);

    const leaveTodayRows = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        employeeId: { in: ids },
        startDate: { lte: todayEnd },
        endDate: { gte: today },
      },
      select: { employeeId: true },
    });
    const onLeaveToday = new Set(leaveTodayRows.map((r) => r.employeeId)).size;

    const horizon14 = addDays(today, 14);
    const upcomingProbationReviews14d = await prisma.performanceReview.count({
      where: {
        employeeId: { in: ids },
        type: {
          in: [
            PerformanceReviewType.PROBATION_30,
            PerformanceReviewType.PROBATION_60,
            PerformanceReviewType.PROBATION_90,
          ],
        },
        status: { not: PerformanceReviewStatus.COMPLETE },
        periodEnd: { gte: today, lte: horizon14 },
      },
    });

    const pendingRequests = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.PENDING,
        employeeId: { in: ids },
      },
      orderBy: { createdAt: "asc" },
      take: 20,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            email: true,
          },
        },
        leaveType: true,
      },
    });

    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

    const approvedLeave = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        employeeId: { in: ids },
        startDate: { lte: weekEnd },
        endDate: { gte: weekStart },
      },
      select: {
        employeeId: true,
        startDate: true,
        endDate: true,
      },
    });

    const teamAvailabilityColumns = buildTeamAvailabilityColumns(
      team,
      teamSize,
      approvedLeave,
      today,
      weekStart,
      weekEnd
    );

    const since = subDays(new Date(), 90);
    const [recentLeaveIds, reviewRows] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: {
          employeeId: { in: ids },
          createdAt: { gte: since },
        },
        select: { id: true },
      }),
      prisma.performanceReview.findMany({
        where: { employeeId: { in: ids } },
        select: { id: true },
      }),
    ]);
    const leaveIdList = recentLeaveIds.map((r) => r.id);
    const reviewIdList = reviewRows.map((r) => r.id);

    const [logsEmp, logsLeave, logsReview] = await Promise.all([
      prisma.auditLog.findMany({
        where: { entityType: "Employee", entityId: { in: ids } },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          user: {
            select: {
              email: true,
              employee: {
                select: {
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                },
              },
            },
          },
        },
      }),
      leaveIdList.length
        ? prisma.auditLog.findMany({
            where: {
              entityType: "LeaveRequest",
              entityId: { in: leaveIdList },
            },
            orderBy: { createdAt: "desc" },
            take: 15,
            include: {
              user: {
                select: {
                  email: true,
                  employee: {
                    select: {
                      firstName: true,
                      lastName: true,
                      avatarUrl: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      reviewIdList.length
        ? prisma.auditLog.findMany({
            where: {
              entityType: "PerformanceReview",
              entityId: { in: reviewIdList },
            },
            orderBy: { createdAt: "desc" },
            take: 15,
            include: {
              user: {
                select: {
                  email: true,
                  employee: {
                    select: {
                      firstName: true,
                      lastName: true,
                      avatarUrl: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const merged = [...logsEmp, ...logsLeave, ...logsReview].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
    const seen = new Set<string>();
    const topLogs = merged
      .filter((l) => {
        if (seen.has(l.id)) return false;
        seen.add(l.id);
        return true;
      })
      .slice(0, 10);

    const teamById = new Map(team.map((m) => [m.id, m]));
    const leaveIdsForLogs = topLogs
      .filter((l) => l.entityType === "LeaveRequest")
      .map((x) => x.entityId);
    const reviewIdsForLogs = topLogs
      .filter((l) => l.entityType === "PerformanceReview")
      .map((x) => x.entityId);

    const [leaveMeta, reviewMeta] = await Promise.all([
      leaveIdsForLogs.length
        ? prisma.leaveRequest.findMany({
            where: { id: { in: leaveIdsForLogs } },
            select: { id: true, employeeId: true },
          })
        : Promise.resolve([]),
      reviewIdsForLogs.length
        ? prisma.performanceReview.findMany({
            where: { id: { in: reviewIdsForLogs } },
            select: { id: true, employeeId: true },
          })
        : Promise.resolve([]),
    ]);

    const leaveById = new Map(leaveMeta.map((r) => [r.id, r]));
    const reviewById = new Map(reviewMeta.map((r) => [r.id, r]));

    const recentTeamActivity = topLogs.map((log) => {
      let subject:
        | {
            id: string;
            firstName: string;
            lastName: string;
            avatarUrl: string | null;
          }
        | undefined;
      if (log.entityType === "Employee") {
        subject = teamById.get(log.entityId);
      } else if (log.entityType === "LeaveRequest") {
        const lr = leaveById.get(log.entityId);
        if (lr) subject = teamById.get(lr.employeeId);
      } else if (log.entityType === "PerformanceReview") {
        const pr = reviewById.get(log.entityId);
        if (pr) subject = teamById.get(pr.employeeId);
      }

      const actorEmp = log.user?.employee;
      const actor = {
        firstName: actorEmp?.firstName ?? null,
        lastName: actorEmp?.lastName ?? null,
      };
      return {
        id: log.id,
        createdAt: log.createdAt,
        action: log.action,
        entityType: log.entityType,
        summary: formatTeamActivityLine(
          log.action,
          log.entityType,
          actor,
          subject
        ),
        actor: {
          email: log.user?.email ?? null,
          firstName: actorEmp?.firstName ?? null,
          lastName: actorEmp?.lastName ?? null,
          avatarUrl: actorEmp?.avatarUrl ?? null,
        },
        subject,
      };
    });

    return {
      hasEmployeeRecord: true as const,
      managerEmployeeId: me.id,
      teamSize,
      pendingApprovals,
      onLeaveToday,
      upcomingProbationReviews14d,
      pendingRequests,
      teamMembers: team,
      teamAvailabilityColumns,
      recentTeamActivity,
    };
  }),

  teamMembers: managerProcedure.query(async ({ ctx }) => {
    const ctxTeam = await getManagerTeamContext(ctx.user.id);
    if (!ctxTeam) return [];
    return ctxTeam.team;
  }),

  pendingApprovals: managerProcedure.query(async ({ ctx }) => {
    const ctxTeam = await getManagerTeamContext(ctx.user.id);
    if (!ctxTeam || ctxTeam.ids.length === 0) return [];
    return prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.PENDING,
        employeeId: { in: ctxTeam.ids },
      },
      orderBy: { createdAt: "asc" },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            email: true,
          },
        },
        leaveType: true,
      },
    });
  }),

  teamAvailability: managerProcedure.query(async ({ ctx }) => {
    const ctxTeam = await getManagerTeamContext(ctx.user.id);
    if (!ctxTeam || ctxTeam.teamSize === 0) return [];

    const today = startOfDay(new Date());
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

    const approvedLeave = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        employeeId: { in: ctxTeam.ids },
        startDate: { lte: weekEnd },
        endDate: { gte: weekStart },
      },
      select: {
        employeeId: true,
        startDate: true,
        endDate: true,
      },
    });

    return buildTeamAvailabilityColumns(
      ctxTeam.team,
      ctxTeam.teamSize,
      approvedLeave,
      today,
      weekStart,
      weekEnd
    );
  }),
});
