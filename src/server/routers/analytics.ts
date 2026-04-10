import { z } from "zod";
import {
  addDays,
  addMonths,
  eachMonthOfInterval,
  endOfDay,
  endOfMonth,
  endOfQuarter,
  format,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  subMonths,
} from "date-fns";
import {
  AuditAction,
  EmployeeStatus,
  JobStatus,
  LeaveRequestStatus,
  PerformanceReviewStatus,
  PerformanceReviewType,
  PipelineStage,
  Prisma,
  SignatureStatus,
} from "@prisma/client";
import { createTRPCRouter, adminProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { describeAuditAction } from "@/lib/audit-format";
import { employedAtFilter } from "@/lib/employed-at-filter";

function pctDelta(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

const dashboardInput = z.object({
  dateFrom: z.coerce.date(),
  dateTo: z.coerce.date(),
  departmentId: z.string().uuid().optional(),
  leaveTypeIds: z.array(z.string().uuid()).optional(),
  absenceThresholdPct: z.number().min(0).max(100).optional(),
  reviewScoreKind: z.enum(["probation", "appraisal", "all"]).default("all"),
});

function employeeDeptFilter(
  departmentId?: string
): Prisma.EmployeeWhereInput | undefined {
  if (!departmentId) return undefined;
  return { departmentId };
}

async function computeAnalyticsDashboard(input: z.infer<typeof dashboardInput>) {
    const { dateFrom, dateTo, departmentId, leaveTypeIds, reviewScoreKind } =
      input;
    const ef = employeeDeptFilter(departmentId);
    const absenceThreshold = input.absenceThresholdPct ?? 5;

    const rangeMonthStart = startOfMonth(dateFrom);
    const rangeMonthEnd = startOfMonth(dateTo);
    const monthStarts =
      rangeMonthStart <= rangeMonthEnd
        ? eachMonthOfInterval({
            start: rangeMonthStart,
            end: rangeMonthEnd,
          }).filter((d) => d <= dateTo)
        : [rangeMonthEnd];

    const headcountOverTime = await Promise.all(
      monthStarts.map(async (mStart) => {
        const mEnd = endOfMonth(mStart);
        const cap = mEnd > dateTo ? dateTo : mEnd;
        const count = await prisma.employee.count({
          where: {
            startDate: { lte: cap },
            status: { not: EmployeeStatus.TERMINATED },
            ...ef,
          },
        });
        return {
          month: format(mStart, "MMM yyyy"),
          monthKey: format(mStart, "yyyy-MM"),
          count,
        };
      })
    );

    const quarters: { label: string; start: Date; end: Date }[] = [];
    let q = startOfQuarter(dateFrom);
    while (q <= dateTo) {
      const qEnd = endOfQuarter(q);
      quarters.push({
        label: format(q, "QQQ yyyy"),
        start: q,
        end: qEnd > dateTo ? dateTo : qEnd,
      });
      q = addMonths(q, 3);
    }

    const attritionByQuarter = await Promise.all(
      quarters.map(async (q) => {
        const logs = await prisma.auditLog.findMany({
          where: {
            entityType: "Employee",
            action: AuditAction.UPDATE,
            createdAt: { gte: q.start, lte: q.end },
          },
          select: { entityId: true, metadata: true },
        });
        const latestByEmp = new Map<string, (typeof logs)[number]>();
        for (const log of logs) {
          latestByEmp.set(log.entityId, log);
        }
        const empIds = [...latestByEmp.keys()];
        const inScope = await prisma.employee.findMany({
          where: {
            id: { in: empIds },
            ...(ef ?? {}),
          },
          select: { id: true },
        });
        const allowed = new Set(inScope.map((e) => e.id));
        let voluntary = 0;
        let involuntary = 0;
        for (const [empId, log] of latestByEmp) {
          if (!allowed.has(empId)) continue;
          const meta = log.metadata as {
            changes?: { field?: string; newValue?: unknown }[];
            terminationCategory?: string;
          } | null;
          const terminated = meta?.changes?.some(
            (c) =>
              c.field === "status" &&
              String(c.newValue) === EmployeeStatus.TERMINATED
          );
          if (!terminated) continue;
          if (meta?.terminationCategory === "VOLUNTARY") voluntary += 1;
          else involuntary += 1;
        }
        const head = await prisma.employee.count({
          where: {
            startDate: { lte: q.end },
            status: { not: EmployeeStatus.TERMINATED },
            ...ef,
          },
        });
        const denom = Math.max(1, head);
        return {
          quarter: q.label,
          voluntaryCount: voluntary,
          involuntaryCount: involuntary,
          voluntaryRate: Math.round((voluntary / denom) * 1000) / 10,
          involuntaryRate: Math.round((involuntary / denom) * 1000) / 10,
        };
      })
    );

    const leaveWhere: Prisma.LeaveRequestWhereInput = {
      status: LeaveRequestStatus.APPROVED,
      startDate: { lte: dateTo },
      endDate: { gte: dateFrom },
      employee: ef ?? {},
    };
    if (leaveTypeIds?.length) {
      leaveWhere.leaveTypeId = { in: leaveTypeIds };
    }
    const leaveRows = await prisma.leaveRequest.findMany({
      where: leaveWhere,
      include: { leaveType: true },
    });

    const leaveByTypeMonth = new Map<string, Map<string, number>>();
    for (const r of leaveRows) {
      const mk = format(r.startDate, "yyyy-MM");
      const tk = r.leaveType.name;
      if (!leaveByTypeMonth.has(mk)) leaveByTypeMonth.set(mk, new Map());
      const inner = leaveByTypeMonth.get(mk)!;
      inner.set(tk, (inner.get(tk) ?? 0) + Number(r.workingDays));
    }
    const leaveTypeNames = [
      ...new Set(leaveRows.map((r) => r.leaveType.name)),
    ].sort();
    const leaveMonths = [...leaveByTypeMonth.keys()].sort();
    const leaveUsageStacked = leaveMonths.map((mk) => {
      const row: Record<string, string | number> = { month: mk };
      const inner = leaveByTypeMonth.get(mk)!;
      for (const t of leaveTypeNames) {
        row[t] = inner.get(t) ?? 0;
      }
      return row;
    });
    const leaveTypeColors = Object.fromEntries(
      leaveRows.map((r) => [r.leaveType.name, r.leaveType.colorHex])
    );

    const absenceByMonth = await Promise.all(
      monthStarts.map(async (mStart) => {
        const mEnd = endOfMonth(mStart) > dateTo ? dateTo : endOfMonth(mStart);
        const lost = leaveRows
          .filter(
            (r) => r.startDate <= mEnd && r.endDate >= mStart
          )
          .reduce((a, r) => a + Number(r.workingDays), 0);
        const hc = await prisma.employee.count({
          where: {
            startDate: { lte: mEnd },
            status: { not: EmployeeStatus.TERMINATED },
            ...ef,
          },
        });
        const wd = 22;
        const rate =
          hc > 0 && wd > 0 ? (lost / (hc * wd)) * 100 : 0;
        return {
          month: format(mStart, "MMM yyyy"),
          rate: Math.round(rate * 100) / 100,
          daysLost: Math.round(lost * 10) / 10,
        };
      })
    );

    const hiredApps = await prisma.application.findMany({
      where: {
        stage: PipelineStage.HIRED,
        updatedAt: { gte: dateFrom, lte: dateTo },
        job: departmentId ? { departmentId } : undefined,
      },
      include: {
        job: {
          select: {
            title: true,
            createdAt: true,
            department: { select: { name: true } },
          },
        },
      },
    });
    const tthByRole = new Map<string, { total: number; n: number }>();
    for (const a of hiredApps) {
      const days = Math.max(
        0,
        (a.updatedAt.getTime() - a.job.createdAt.getTime()) / 86400000
      );
      const key = a.job.title;
      const cur = tthByRole.get(key) ?? { total: 0, n: 0 };
      cur.total += days;
      cur.n += 1;
      tthByRole.set(key, cur);
    }
    const timeToHireAll =
      hiredApps.length > 0
        ? hiredApps.reduce(
            (acc, a) =>
              acc +
              Math.max(
                0,
                (a.updatedAt.getTime() - a.job.createdAt.getTime()) / 86400000
              ),
            0
          ) / hiredApps.length
        : 0;
    const timeToHire = [...tthByRole.entries()].map(([role, v]) => ({
      role,
      avgDays: v.n ? Math.round((v.total / v.n) * 10) / 10 : 0,
    }));
    const timeToHireAverage = Math.round(timeToHireAll * 10) / 10;

    const funnelApps = await prisma.application.findMany({
      where: {
        appliedAt: { gte: dateFrom, lte: dateTo },
        job: departmentId ? { departmentId } : undefined,
      },
      select: { stage: true },
    });
    const stageOrder: PipelineStage[] = [
      PipelineStage.APPLIED,
      PipelineStage.SCREENING,
      PipelineStage.INTERVIEW,
      PipelineStage.OFFER,
      PipelineStage.HIRED,
    ];
    const stageCounts: Record<string, number> = {};
    for (const s of stageOrder) stageCounts[s] = 0;
    for (const a of funnelApps) {
      if (a.stage in stageCounts) stageCounts[a.stage]++;
    }
    const recruitmentFunnel = stageOrder.map((stage, i) => {
      const c = stageCounts[stage] ?? 0;
      const prevStage = i > 0 ? stageOrder[i - 1] : null;
      const prevC = prevStage ? (stageCounts[prevStage] ?? 0) : 0;
      const dropOffPct =
        prevStage && prevC > 0
          ? Math.max(0, Math.round(((prevC - c) / prevC) * 100))
          : 0;
      return {
        stage: stage.replace(/_/g, " "),
        stageKey: stage,
        count: c,
        dropOffPct,
      };
    });

    const deptCounts = await prisma.employee.groupBy({
      by: ["departmentId"],
      where: {
        status: { not: EmployeeStatus.TERMINATED },
        ...ef,
      },
      _count: { id: true },
    });
    const deptNames = await prisma.department.findMany({
      select: { id: true, name: true },
    });
    const nameById = new Map(deptNames.map((d) => [d.id, d.name]));
    const headcountByDepartment = deptCounts.map((d) => ({
      departmentId: d.departmentId,
      name: nameById.get(d.departmentId) ?? "Unknown",
      value: d._count.id,
    }));

    const contractWindow = new Date();
    contractWindow.setDate(contractWindow.getDate() + 90);
    const contractExpiry = await prisma.employee.findMany({
      where: {
        contractEndDate: {
          not: null,
          gte: new Date(),
          lte: contractWindow,
        },
        ...ef,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        contractEndDate: true,
        department: { select: { name: true } },
        jobTitle: true,
      },
      orderBy: { contractEndDate: "asc" },
    });
    const contractRows = contractExpiry.map((e) => {
      const days =
        e.contractEndDate!
          ? Math.ceil(
              (e.contractEndDate.getTime() - Date.now()) / 86400000
            )
          : 999;
      return {
        ...e,
        daysUntil: days,
        urgency:
          days <= 30 ? "critical" : days <= 60 ? "warning" : "soon",
      };
    });

    const onboardEmps = await prisma.employee.findMany({
      where: {
        startDate: { gte: dateFrom, lte: dateTo },
        ...ef,
      },
      select: { id: true, startDate: true },
    });
    const cohortMap = new Map<
      string,
      { emp: number; sumOnTimePct: number }
    >();
    for (const e of onboardEmps) {
      const ck = format(e.startDate, "yyyy-MM");
      const tasks = await prisma.employeeOnboardingTask.findMany({
        where: { employeeId: e.id },
      });
      if (!tasks.length) continue;
      let complete = 0;
      let onTime = 0;
      for (const t of tasks) {
        if (t.status !== "COMPLETE" || !t.completedAt) continue;
        complete += 1;
        const due = addDays(e.startDate, t.dueDayOffset);
        if (t.completedAt <= endOfDay(due)) onTime += 1;
      }
      if (!complete) continue;
      const pct = (onTime / complete) * 100;
      const cur = cohortMap.get(ck) ?? { emp: 0, sumOnTimePct: 0 };
      cur.emp += 1;
      cur.sumOnTimePct += pct;
      cohortMap.set(ck, cur);
    }
    const onboardingCohorts = [...cohortMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cohort, v]) => ({
        cohort,
        completionPct: v.emp ? Math.round((v.sumOnTimePct / v.emp) * 10) / 10 : 0,
        hires: v.emp,
      }));

    const reviewTypeFilter: Prisma.PerformanceReviewWhereInput = {};
    if (reviewScoreKind === "probation") {
      reviewTypeFilter.type = {
        in: [
          PerformanceReviewType.PROBATION_30,
          PerformanceReviewType.PROBATION_60,
          PerformanceReviewType.PROBATION_90,
        ],
      };
    } else if (reviewScoreKind === "appraisal") {
      reviewTypeFilter.type = PerformanceReviewType.APPRAISAL;
    }

    const reviews = await prisma.performanceReview.findMany({
      where: {
        completedAt: { not: null, gte: dateFrom, lte: dateTo },
        employee: ef ?? {},
        ...reviewTypeFilter,
      },
      select: { overallScore: true },
    });
    const bins = [0, 0, 0, 0, 0];
    for (const r of reviews) {
      const s = Math.min(4, Math.max(0, Math.floor(Number(r.overallScore) - 1)));
      bins[s]++;
    }
    const scoreHistogram = bins.map((count, i) => ({
      range: `${i + 1}–${i + 2}`,
      count,
    }));
    const maxBin = Math.max(...bins, 1);
    const scoreBellOverlay = bins.map((_, i) => ({
      range: `${i + 1}–${i + 2}`,
      bell: Math.round(maxBin * Math.exp(-Math.pow(i - 1.5, 2) / 1.2) * 10) / 10,
    }));
    const avgScore =
      reviews.length > 0
        ? reviews.reduce((a, r) => a + Number(r.overallScore), 0) /
          reviews.length
        : 0;

    const prob = await prisma.performanceReview.groupBy({
      by: ["recommendation"],
      where: {
        type: {
          in: [
            PerformanceReviewType.PROBATION_30,
            PerformanceReviewType.PROBATION_60,
            PerformanceReviewType.PROBATION_90,
          ],
        },
        status: PerformanceReviewStatus.COMPLETE,
        completedAt: { gte: dateFrom, lte: dateTo },
        employee: ef ?? {},
        recommendation: { not: null },
      },
      _count: { id: true },
    });
    const probationDonut = prob
      .filter((p) => p.recommendation)
      .map((p) => ({
        name: String(p.recommendation).replace(/_/g, " "),
        key: String(p.recommendation),
        value: p._count.id,
      }));
    const probationReviewTotal = probationDonut.reduce(
      (a, p) => a + p.value,
      0
    );

    return {
      headcountOverTime,
      attritionByQuarter,
      leaveUsageStacked,
      leaveTypeNames,
      leaveTypeColors,
      absenceByMonth,
      absenceTarget: absenceThreshold,
      timeToHire,
      timeToHireAverage,
      recruitmentFunnel,
      headcountByDepartment,
      contractExpiry: contractRows,
      onboardingCohorts,
      scoreHistogram,
      scoreBellOverlay,
      avgOverallScore: Math.round(avgScore * 100) / 100,
      probationDonut,
      probationReviewTotal,
    };
}

export const analyticsRouter = createTRPCRouter({
  dashboard: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => computeAnalyticsDashboard(input)),

  reportHeadcountOverTime: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.headcountOverTime;
    }),
  reportAttrition: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.attritionByQuarter;
    }),
  reportLeaveUsage: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return {
        leaveUsageStacked: d.leaveUsageStacked,
        leaveTypeNames: d.leaveTypeNames,
        leaveTypeColors: d.leaveTypeColors,
      };
    }),
  reportAbsenceRate: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return {
        absenceByMonth: d.absenceByMonth,
        absenceTarget: d.absenceTarget,
      };
    }),
  reportTimeToHire: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return {
        timeToHire: d.timeToHire,
        timeToHireAverage: d.timeToHireAverage,
      };
    }),
  reportRecruitmentFunnel: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.recruitmentFunnel;
    }),
  reportHeadcountByDepartment: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.headcountByDepartment;
    }),
  reportContractExpiry: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.contractExpiry;
    }),
  reportOnboardingCohorts: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return d.onboardingCohorts;
    }),
  reportScoreDistribution: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return {
        scoreHistogram: d.scoreHistogram,
        avgOverallScore: d.avgOverallScore,
        scoreBellOverlay: d.scoreBellOverlay,
      };
    }),
  reportProbationPassRate: adminProcedure
    .input(dashboardInput)
    .query(async ({ input }) => {
      const d = await computeAnalyticsDashboard(input);
      return {
        probationDonut: d.probationDonut,
        probationReviewTotal: d.probationReviewTotal,
      };
    }),

  /** Admin home dashboard — KPI values + % vs prior month window */
  dashboardStats: adminProcedure.query(async () => {
    const now = new Date();
    const som = startOfMonth(now);
    const eom = endOfMonth(now);
    const eomPrev = endOfMonth(subMonths(now, 1));
    const somPrev = startOfMonth(subMonths(now, 1));

    const [
      headcountNow,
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
      prisma.employee.count({ where: employedAtFilter(now) }),
      prisma.employee.count({ where: employedAtFilter(eomPrev) }),
      prisma.employee.count({
        where: { startDate: { gte: som, lte: eom } },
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
        changePct: pctDelta(headcountNow, headcountPrevMonthEnd),
      },
      newHiresThisMonth: {
        value: newHiresThisMonth,
        changePct: pctDelta(newHiresThisMonth, newHiresLastMonth),
      },
      openPositions: {
        value: openPositions,
        changePct: pctDelta(openPositions, openPositionsPrev),
      },
      pendingLeaveRequests: {
        value: pendingLeave,
        changePct: pctDelta(pendingLeave, pendingLeavePrev),
      },
      docsAwaitingSignature: {
        value: docsPending,
        changePct: pctDelta(docsPending, docsPendingPrev),
      },
      upcomingProbationReviews: {
        value: probationUpcoming,
        changePct: pctDelta(probationUpcoming, probationPrevWindow),
      },
    };
  }),

  pendingActions: adminProcedure.query(async () => {
    const now = new Date();
    const dayStart = startOfDay(now);

    const [leaves, docs, reviews] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { status: LeaveRequestStatus.PENDING },
        orderBy: { createdAt: "asc" },
        take: 10,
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
          OR: [
            { periodEnd: { lt: dayStart } },
            {
              periodEnd: { gte: dayStart, lte: addDays(now, 30) },
            },
          ],
        },
        orderBy: { periodEnd: "asc" },
        take: 15,
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
    ]);

    type Item = {
      kind: "leave" | "document" | "probation";
      id: string;
      createdAt: Date;
      title: string;
      subtitle: string;
      employeeName: string;
      employeeId: string;
      sortKey: number;
    };

    const items: Item[] = [];

    for (const l of leaves) {
      const name = `${l.employee.firstName} ${l.employee.lastName}`;
      items.push({
        kind: "leave",
        id: l.id,
        createdAt: l.createdAt,
        title: `Leave request — ${l.leaveType.name}`,
        subtitle: `${format(l.startDate, "MMM d")} – ${format(l.endDate, "MMM d, yyyy")}`,
        employeeName: name,
        employeeId: l.employee.id,
        sortKey: l.createdAt.getTime(),
      });
    }

    for (const d of docs) {
      const name = `${d.employee.firstName} ${d.employee.lastName}`;
      items.push({
        kind: "document",
        id: d.id,
        createdAt: d.createdAt,
        title: d.name,
        subtitle: "Awaiting signature",
        employeeName: name,
        employeeId: d.employee.id,
        sortKey: d.createdAt.getTime(),
      });
    }

    for (const r of reviews) {
      const name = `${r.employee.firstName} ${r.employee.lastName}`;
      const overdue = r.periodEnd < dayStart;
      items.push({
        kind: "probation",
        id: r.id,
        createdAt: r.createdAt,
        title: `Probation review (${r.type.replace(/_/g, " ").toLowerCase()})`,
        subtitle: overdue
          ? `Overdue · was due ${format(r.periodEnd, "MMM d, yyyy")}`
          : `Due ${format(r.periodEnd, "MMM d, yyyy")}`,
        employeeName: name,
        employeeId: r.employee.id,
        sortKey: overdue ? r.periodEnd.getTime() - 1e15 : r.periodEnd.getTime(),
      });
    }

    items.sort((a, b) => {
      const ao = a.kind === "probation" && a.subtitle.startsWith("Overdue");
      const bo = b.kind === "probation" && b.subtitle.startsWith("Overdue");
      if (ao !== bo) return ao ? -1 : 1;
      return a.sortKey - b.sortKey;
    });

    return items.slice(0, 10);
  }),

  headcountTrend: adminProcedure
    .input(
      z.object({
        departmentId: z.string().uuid().optional(),
      })
    )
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
            shortLabel: format(m, "MMM"),
            count,
          };
        })
      );

      return points;
    }),

  leaveSummary: adminProcedure.query(async () => {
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

  recruitmentFunnel: adminProcedure.query(async () => {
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

    const map = new Map(counts.map((c) => [c.stage, c._count.id] as const));
    const rows = stages.map((stage) => ({
      stage,
      label: stage
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      count: map.get(stage) ?? 0,
    }));

    const total = rows.reduce((a, r) => a + r.count, 0);

    return rows.map((r) => ({
      ...r,
      percentOfTotal: total > 0 ? Math.round((r.count / total) * 1000) / 10 : 0,
    }));
  }),

  recentActivity: adminProcedure.query(async () => {
    const rows = await prisma.auditLog.findMany({
      take: 15,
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
});
