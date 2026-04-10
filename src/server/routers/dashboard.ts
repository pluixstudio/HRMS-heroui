import { z } from "zod";
import {
  addDays,
  eachMonthOfInterval,
  endOfDay,
  endOfMonth,
  format,
  startOfDay,
  startOfMonth,
  subMonths,
} from "date-fns";
import {
  JobStatus,
  LeaveRequestStatus,
  PerformanceReviewStatus,
  PerformanceReviewType,
  PipelineStage,
  SignatureStatus,
} from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, managerProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { describeAuditAction } from "@/lib/audit-format";
import { employedAtFilter } from "@/lib/employed-at-filter";

const headcountInput = z.object({
  departmentId: z.string().uuid().optional(),
});

export const dashboardRouter = createTRPCRouter({
  kpis: managerProcedure.query(async () => {
    const now = new Date();
    const som = startOfMonth(now);
    const eomPrev = endOfMonth(subMonths(now, 1));
    const somPrev = startOfMonth(subMonths(now, 1));

    const headcountNow = await prisma.employee.count({
      where: employedAtFilter(now),
    });

    const [
      headcountPrevMonthEnd,
      newHiresThisMonth,
      newHiresLastMonth,
      openPositions,
      openPositionsPrev,
      pendingLeave,
      pendingLeavePrev,
      docsPending,
      docsPendingPrev,
      probationUpcoming,
      probationPrevWindow,
    ] = await Promise.all([
      prisma.employee.count({ where: employedAtFilter(eomPrev) }),
      prisma.employee.count({
        where: {
          startDate: { gte: som, lte: endOfMonth(now) },
        },
      }),
      prisma.employee.count({
        where: {
          startDate: { gte: somPrev, lte: endOfMonth(subMonths(now, 1)) },
        },
      }),
      prisma.job.count({ where: { status: JobStatus.PUBLISHED } }),
      prisma.job.count({
        where: {
          status: JobStatus.PUBLISHED,
          createdAt: { lt: som },
        },
      }),
      prisma.leaveRequest.count({
        where: { status: LeaveRequestStatus.PENDING },
      }),
      prisma.leaveRequest.count({
        where: {
          status: LeaveRequestStatus.PENDING,
          createdAt: { lt: som },
        },
      }),
      prisma.generatedDocument.count({
        where: { signatureStatus: SignatureStatus.PENDING },
      }),
      prisma.generatedDocument.count({
        where: {
          signatureStatus: SignatureStatus.PENDING,
          createdAt: { lt: som },
        },
      }),
      prisma.performanceReview.count({
        where: {
          status: PerformanceReviewStatus.SCHEDULED,
          type: {
            in: [
              PerformanceReviewType.PROBATION_30,
              PerformanceReviewType.PROBATION_60,
              PerformanceReviewType.PROBATION_90,
            ],
          },
          periodEnd: { lte: addDays(now, 30), gte: startOfDay(now) },
        },
      }),
      prisma.performanceReview.count({
        where: {
          status: PerformanceReviewStatus.SCHEDULED,
          type: {
            in: [
              PerformanceReviewType.PROBATION_30,
              PerformanceReviewType.PROBATION_60,
              PerformanceReviewType.PROBATION_90,
            ],
          },
          periodEnd: {
            lte: addDays(subMonths(now, 1), 30),
            gte: startOfDay(subMonths(now, 1)),
          },
        },
      }),
    ]);

    return {
      totalHeadcount: {
        value: headcountNow,
        change: headcountNow - headcountPrevMonthEnd,
      },
      newHiresThisMonth: {
        value: newHiresThisMonth,
        change: newHiresThisMonth - newHiresLastMonth,
      },
      openPositions: {
        value: openPositions,
        change: openPositions - openPositionsPrev,
      },
      pendingLeaveRequests: {
        value: pendingLeave,
        change: pendingLeave - pendingLeavePrev,
      },
      docsAwaitingSignature: {
        value: docsPending,
        change: docsPending - docsPendingPrev,
      },
      upcomingProbationReviews: {
        value: probationUpcoming,
        change: probationUpcoming - probationPrevWindow,
      },
    };
  }),

  headcountByMonth: managerProcedure
    .input(headcountInput)
    .query(async ({ input }) => {
      const now = new Date();
      const months = eachMonthOfInterval({
        start: subMonths(startOfMonth(now), 11),
        end: startOfMonth(now),
      });

      const points = await Promise.all(
        months.map(async (m) => {
          const at = endOfMonth(m);
          const count = await prisma.employee.count({
            where: employedAtFilter(at, input.departmentId),
          });
          return {
            monthKey: format(m, "yyyy-MM"),
            label: format(m, "MMM yyyy"),
            count,
          };
        })
      );

      return points;
    }),

  leaveSummaryThisMonth: managerProcedure.query(async () => {
    const now = new Date();
    const rangeStart = startOfMonth(now);
    const rangeEnd = endOfMonth(now);

    const rows = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: rangeEnd },
        endDate: { gte: rangeStart },
      },
      select: {
        workingDays: true,
        leaveType: {
          select: { id: true, name: true, colorHex: true },
        },
      },
    });

    const byType = new Map<
      string,
      { name: string; colorHex: string; days: number }
    >();

    for (const r of rows) {
      const id = r.leaveType.id;
      const prev = byType.get(id) ?? {
        name: r.leaveType.name,
        colorHex: r.leaveType.colorHex,
        days: 0,
      };
      prev.days += Number(r.workingDays);
      byType.set(id, prev);
    }

    return Array.from(byType.entries()).map(([leaveTypeId, v]) => ({
      leaveTypeId,
      name: v.name,
      colorHex: v.colorHex,
      days: v.days,
    }));
  }),

  recruitmentFunnel: managerProcedure.query(async () => {
    const stages: PipelineStage[] = [
      PipelineStage.APPLIED,
      PipelineStage.SCREENING,
      PipelineStage.INTERVIEW,
      PipelineStage.OFFER,
      PipelineStage.HIRED,
    ];

    const counts = await prisma.application.groupBy({
      by: ["stage"],
      _count: { id: true },
      where: { stage: { in: stages } },
    });

    const map = new Map(
      counts.map((c) => [c.stage, c._count.id] as const)
    );

    return stages.map((stage) => ({
      stage,
      label: stage
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      count: map.get(stage) ?? 0,
    }));
  }),

  recentActivity: managerProcedure.query(async () => {
    const rows = await prisma.auditLog.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          include: {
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
    });

    return rows.map((r) => {
      const emp = r.user?.employee;
      const displayName = emp
        ? `${emp.firstName} ${emp.lastName}`
        : r.user?.email ?? "System";

      const meta = r.metadata as Record<string, unknown> | null;
      const summary = describeAuditAction(r.action, r.entityType, meta);

      return {
        id: r.id,
        createdAt: r.createdAt,
        displayName,
        avatarUrl: emp?.avatarUrl ?? null,
        summary,
        action: r.action,
        entityType: r.entityType,
      };
    });
  }),

  pendingActions: managerProcedure.query(async () => {
    const now = new Date();

    const [leaves, docs, reviews] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { status: LeaveRequestStatus.PENDING },
        orderBy: { createdAt: "asc" },
        take: 15,
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true },
          },
          leaveType: { select: { name: true } },
        },
      }),
      prisma.generatedDocument.findMany({
        where: { signatureStatus: SignatureStatus.PENDING },
        orderBy: { createdAt: "asc" },
        take: 10,
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      prisma.performanceReview.findMany({
        where: {
          status: PerformanceReviewStatus.SCHEDULED,
          type: {
            in: [
              PerformanceReviewType.PROBATION_30,
              PerformanceReviewType.PROBATION_60,
              PerformanceReviewType.PROBATION_90,
            ],
          },
          periodEnd: { lte: addDays(now, 30) },
        },
        orderBy: { periodEnd: "asc" },
        take: 10,
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
    ]);

    type Item =
      | {
          kind: "leave";
          id: string;
          createdAt: Date;
          title: string;
          subtitle: string;
          employeeId: string;
        }
      | {
          kind: "document";
          id: string;
          createdAt: Date;
          title: string;
          subtitle: string;
          employeeId: string;
        }
      | {
          kind: "probation";
          id: string;
          createdAt: Date;
          title: string;
          subtitle: string;
          employeeId: string;
        };

    const items: Item[] = [];

    for (const l of leaves) {
      const name = `${l.employee.firstName} ${l.employee.lastName}`;
      items.push({
        kind: "leave",
        id: l.id,
        createdAt: l.createdAt,
        title: `Leave request — ${l.leaveType.name}`,
        subtitle: `${name} · ${format(l.startDate, "MMM d")} – ${format(l.endDate, "MMM d, yyyy")}`,
        employeeId: l.employee.id,
      });
    }

    for (const d of docs) {
      const name = `${d.employee.firstName} ${d.employee.lastName}`;
      items.push({
        kind: "document",
        id: d.id,
        createdAt: d.createdAt,
        title: d.name,
        subtitle: `${name} · awaiting signature`,
        employeeId: d.employee.id,
      });
    }

    for (const r of reviews) {
      const name = `${r.employee.firstName} ${r.employee.lastName}`;
      items.push({
        kind: "probation",
        id: r.id,
        createdAt: r.createdAt,
        title: `Probation review (${r.type.replace(/_/g, " ").toLowerCase()})`,
        subtitle: `${name} · due ${format(r.periodEnd, "MMM d, yyyy")}`,
        employeeId: r.employee.id,
      });
    }

    items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    return items;
  }),

  approveLeaveRequest: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.leaveRequest.findUnique({
        where: { id: input.id },
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Leave request not found" });
      }
      if (row.status !== LeaveRequestStatus.PENDING) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Leave request is not pending",
        });
      }
      await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          approvedById: ctx.user.id,
        },
      });
      return { ok: true as const };
    }),

  rejectLeaveRequest: managerProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        note: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.leaveRequest.findUnique({
        where: { id: input.id },
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Leave request not found" });
      }
      if (row.status !== LeaveRequestStatus.PENDING) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Leave request is not pending",
        });
      }
      await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.REJECTED,
          approvedById: ctx.user.id,
          approverNote: input.note ?? null,
        },
      });
      return { ok: true as const };
    }),
});
