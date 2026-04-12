import { z } from "zod";
import { endOfDay } from "date-fns";
import { TRPCError } from "@trpc/server";
import {
  AuditAction,
  EmploymentType,
  JobStatus,
  PipelineStage,
  Prisma,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { createTRPCRouter, adminProcedure, managerProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";
import { activeAdminUserIds } from "@/lib/notify-recipients";

const recruitmentProcedure = managerProcedure;

/** Best-effort audit row; never fails the caller (e.g. missing user FK / P2003). */
async function safeCreateAuditLog(
  data: Prisma.AuditLogUncheckedCreateInput
): Promise<void> {
  try {
    await prisma.auditLog.create({ data });
  } catch (e) {
    console.warn("Audit log skipped:", e);
  }
}

function parseTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}

const jobListInput = z.object({
  search: z.string().optional(),
  status: z.nativeEnum(JobStatus).optional(),
  departmentId: z.string().uuid().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
});

const candidateListInput = z.object({
  search: z.string().optional(),
  stage: z.nativeEnum(PipelineStage).optional(),
  jobId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

const jobUpsertSchema = z.object({
  title: z.string().min(1),
  departmentId: z.string().uuid(),
  hiringManagerId: z.preprocess(val => val === null || val === '' ? undefined : val, z.string().uuid().optional()),
  locationLabel: z.string().min(1),
  employmentType: z.nativeEnum(EmploymentType),
  salaryMin: z.number().nonnegative().nullable().optional(),
  salaryMax: z.number().nonnegative().nullable().optional(),
  salaryCompetitive: z.boolean().default(false),
  currency: z.string().default("USD"),
  description: z.string(),
  requirements: z.string(),
  benefits: z.string().optional().nullable(),
  internalNotes: z.string().optional().nullable(),
  deadline: z.coerce.date().nullable().optional(),
  status: z.nativeEnum(JobStatus).default(JobStatus.DRAFT),
  postLinkedIn: z.boolean().default(false),
  postIndeed: z.boolean().default(false),
});

export const recruitmentRouter = createTRPCRouter({
  hiringManagers: recruitmentProcedure.query(async () => {
    const users = await prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        role: { in: [UserRole.ADMIN, UserRole.MANAGER] },
      },
      select: {
        id: true,
        email: true,
        employee: {
          select: { firstName: true, lastName: true },
        },
      },
      orderBy: { email: "asc" },
      take: 200,
    });
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      label: u.employee
        ? `${u.employee.firstName} ${u.employee.lastName}`
        : u.email,
    }));
  }),

  listJobs: recruitmentProcedure.input(jobListInput).query(async ({ input }) => {
    const where: Prisma.JobWhereInput = {
      ...(input.search?.trim()
        ? {
            OR: [
              {
                title: {
                  contains: input.search.trim(),
                  mode: "insensitive" as const,
                },
              },
              {
                locationLabel: {
                  contains: input.search.trim(),
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.departmentId ? { departmentId: input.departmentId } : {}),
    };

    const skip = (input.page - 1) * input.pageSize;

    const [total, rows] = await prisma.$transaction([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take: input.pageSize,
        include: {
          department: { select: { id: true, name: true } },
          hiringManager: {
            select: {
              id: true,
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
          _count: { select: { applications: true } },
        },
      }),
    ]);

    return {
      total,
      items: rows.map((j) => ({
        id: j.id,
        title: j.title,
        department: j.department,
        locationLabel: j.locationLabel,
        employmentType: j.employmentType,
        status: j.status,
        deadline: j.deadline,
        applicationsCount: j._count.applications,
        hiringManager: j.hiringManager,
        updatedAt: j.updatedAt,
      })),
    };
  }),

  listCandidates: recruitmentProcedure
    .input(candidateListInput)
    .query(async ({ input }) => {
      const appWhere: Prisma.ApplicationWhereInput = {
        ...(input.stage ? { stage: input.stage } : {}),
        ...(input.jobId ? { jobId: input.jobId } : {}),
        ...(input.dateFrom || input.dateTo
          ? {
              appliedAt: {
                ...(input.dateFrom ? { gte: input.dateFrom } : {}),
                ...(input.dateTo ? { lte: endOfDay(input.dateTo) } : {}),
              },
            }
          : {}),
        ...(input.search?.trim()
          ? {
              candidate: {
                OR: [
                  {
                    firstName: {
                      contains: input.search.trim(),
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    lastName: {
                      contains: input.search.trim(),
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    email: {
                      contains: input.search.trim(),
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            }
          : {}),
      };

      const skip = (input.page - 1) * input.pageSize;

      const [total, applications] = await prisma.$transaction([
        prisma.application.count({ where: appWhere }),
        prisma.application.findMany({
          where: appWhere,
          orderBy: { appliedAt: "desc" },
          skip,
          take: input.pageSize,
          include: {
            candidate: true,
            job: {
              select: {
                id: true,
                title: true,
                department: { select: { id: true, name: true } },
              },
            },
          },
        }),
      ]);

      return {
        total,
        items: applications.map((a) => ({
          applicationId: a.id,
          candidateId: a.candidateId,
          firstName: a.candidate.firstName,
          lastName: a.candidate.lastName,
          email: a.candidate.email,
          jobTitle: a.job.title,
          jobId: a.job.id,
          stage: a.stage,
          rating: a.rating,
          appliedAt: a.appliedAt,
        })),
      };
    }),

  getJob: recruitmentProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const job = await prisma.job.findUnique({
        where: { id: input.id },
        include: {
          department: true,
          hiringManager: {
            select: {
              id: true,
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });
      if (!job) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Job not found" });
      }
      return job;
    }),

  createJob: adminProcedure.input(jobUpsertSchema).mutation(async ({ input }) => {
    if (input.hiringManagerId) {
      const hm = await prisma.user.findUnique({
        where: { id: input.hiringManagerId },
      });
      if (!hm) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid hiring manager",
        });
      }
    }
    const dept = await prisma.department.findUnique({
      where: { id: input.departmentId },
    });
    if (!dept) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid department" });
    }

    return prisma.job.create({
      data: {
        title: input.title,
        departmentId: input.departmentId,
        description: input.description,
        requirements: input.requirements,
        locationLabel: input.locationLabel,
        employmentType: input.employmentType,
        status: input.status,
        ...(input.hiringManagerId && { hiringManagerId: input.hiringManagerId }),
        ...(input.salaryMin != null && { salaryMin: input.salaryMin }),
        ...(input.salaryMax != null && { salaryMax: input.salaryMax }),
        ...(input.deadline && { deadline: input.deadline }),
        salaryCompetitive: input.salaryCompetitive ?? false,
        currency: input.currency ?? "USD",
        benefits: input.benefits,
        internalNotes: input.internalNotes,
        postLinkedIn: input.postLinkedIn ?? false,
        postIndeed: input.postIndeed ?? false,
      },
    });
  }),

  updateJob: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: jobUpsertSchema.partial(),
      })
    )
    .mutation(async ({ input }) => {
      const existing = await prisma.job.findUnique({ where: { id: input.id } });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Job not found" });
      }
      const d = input.data;
      if (d.hiringManagerId) {
        const hm = await prisma.user.findUnique({
          where: { id: d.hiringManagerId },
        });
        if (!hm) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid hiring manager",
          });
        }
      }
      return prisma.job.update({
        where: { id: input.id },
        data: {
          ...(d.title != null ? { title: d.title } : {}),
          ...(d.departmentId != null ? { departmentId: d.departmentId } : {}),
          ...(d.hiringManagerId ? { hiringManagerId: d.hiringManagerId } : {}),
          ...(d.locationLabel != null ? { locationLabel: d.locationLabel } : {}),
          ...(d.employmentType != null ? { employmentType: d.employmentType } : {}),
          ...(d.salaryMin !== undefined ? { salaryMin: d.salaryMin } : {}),
          ...(d.salaryMax !== undefined ? { salaryMax: d.salaryMax } : {}),
          ...(d.salaryCompetitive != null ? { salaryCompetitive: d.salaryCompetitive } : {}),
          ...(d.currency != null ? { currency: d.currency } : {}),
          ...(d.description != null ? { description: d.description } : {}),
          ...(d.requirements != null ? { requirements: d.requirements } : {}),
          ...(d.benefits !== undefined ? { benefits: d.benefits } : {}),
          ...(d.internalNotes !== undefined ? { internalNotes: d.internalNotes } : {}),
          ...(d.deadline !== undefined ? { deadline: d.deadline } : {}),
          ...(d.status != null ? { status: d.status } : {}),
          ...(d.postLinkedIn != null ? { postLinkedIn: d.postLinkedIn } : {}),
          ...(d.postIndeed != null ? { postIndeed: d.postIndeed } : {}),
        },
      });
    }),

  closeJob: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.job.update({
        where: { id: input.id },
        data: { status: JobStatus.CLOSED },
      });
      return { ok: true as const };
    }),

  deleteJob: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.job.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),

  jobsForPipeline: recruitmentProcedure.query(async () => {
    const jobs = await prisma.job.findMany({
      where: { status: { in: [JobStatus.PUBLISHED, JobStatus.DRAFT] } },
      select: { id: true, title: true, status: true },
      orderBy: { title: "asc" },
      take: 200,
    });
    return jobs;
  }),

  pipelineByJob: recruitmentProcedure
    .input(z.object({ jobId: z.string().uuid() }))
    .query(async ({ input }) => {
      const job = await prisma.job.findUnique({ where: { id: input.jobId } });
      if (!job) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Job not found" });
      }

      const apps = await prisma.application.findMany({
        where: { jobId: input.jobId },
        include: {
          candidate: true,
          job: {
            select: {
              id: true,
              title: true,
              departmentId: true,
            },
          },
        },
        orderBy: { appliedAt: "desc" },
      });

      const stages = [
        PipelineStage.APPLIED,
        PipelineStage.SCREENING,
        PipelineStage.INTERVIEW,
        PipelineStage.OFFER,
        PipelineStage.HIRED,
        PipelineStage.REJECTED,
      ] as const;

      const byStage = {} as Record<(typeof stages)[number], typeof apps>;
      for (const s of stages) {
        byStage[s] = [];
      }
      for (const a of apps) {
        byStage[a.stage].push(a);
      }

      return { job: { id: job.id, title: job.title }, byStage, applications: apps };
    }),

  updateApplicationStage: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        stage: z.nativeEnum(PipelineStage),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const app = await prisma.application.findUnique({
        where: { id: input.applicationId },
        include: {
          job: { select: { id: true, title: true, hiringManagerId: true } },
          candidate: { select: { firstName: true, lastName: true } },
        },
      });
      if (!app) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      const prev = app.stage;
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { stage: input.stage },
      });

      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.UPDATE,
        entityType: "Application",
        entityId: input.applicationId,
        metadata: {
          field: "stage",
          from: prev,
          to: input.stage,
        },
      });

      const adminIds = await activeAdminUserIds();
      const targets = new Set<string>([
        ...adminIds,
        ...(app.job.hiringManagerId ? [app.job.hiringManagerId] : []),
      ]);
      const stageLabel = input.stage.replace(/_/g, " ");
      const prevLabel = prev.replace(/_/g, " ");
      for (const uid of targets) {
        await createNotification({
          userId: uid,
          type: NOTIFICATION_TYPES.CANDIDATE_STAGE_CHANGED,
          title: "Candidate stage updated",
          message: `${app.candidate.firstName} ${app.candidate.lastName} moved from ${prevLabel} to ${stageLabel} for ${app.job.title}.`,
          linkUrl: `/recruitment/pipeline?jobId=${app.job.id}`,
          entityType: "Application",
          entityId: input.applicationId,
          actorId: ctx.user.id,
        });
      }

      return { ok: true as const, previousStage: prev };
    }),

  rejectApplication: recruitmentProcedure
    .input(z.object({ applicationId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const app = await prisma.application.findUnique({
        where: { id: input.applicationId },
        include: {
          job: { select: { id: true, title: true, hiringManagerId: true } },
          candidate: { select: { firstName: true, lastName: true } },
        },
      });
      if (!app) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      const prev = app.stage;
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { stage: PipelineStage.REJECTED },
      });

      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.UPDATE,
        entityType: "Application",
        entityId: input.applicationId,
        metadata: { field: "stage", from: prev, to: PipelineStage.REJECTED },
      });

      const adminIds = await activeAdminUserIds();
      const targets = new Set<string>([
        ...adminIds,
        ...(app.job.hiringManagerId ? [app.job.hiringManagerId] : []),
      ]);
      const prevLabel = prev.replace(/_/g, " ");
      for (const uid of targets) {
        await createNotification({
          userId: uid,
          type: NOTIFICATION_TYPES.CANDIDATE_STAGE_CHANGED,
          title: "Candidate rejected",
          message: `${app.candidate.firstName} ${app.candidate.lastName} was rejected (${prevLabel} → rejected) for ${app.job.title}.`,
          linkUrl: `/recruitment/pipeline?jobId=${app.job.id}`,
          entityType: "Application",
          entityId: input.applicationId,
          actorId: ctx.user.id,
        });
      }

      return { ok: true as const };
    }),

  getCandidate: recruitmentProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const candidate = await prisma.candidate.findUnique({
        where: { id: input.id },
        include: {
          applications: {
            include: {
              job: {
                include: { department: { select: { id: true, name: true } } },
              },
            },
            orderBy: { appliedAt: "desc" },
          },
        },
      });
      if (!candidate) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Candidate not found" });
      }
      return candidate;
    }),

  updateApplicationRating: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        rating: z.number().int().min(1).max(5).nullable(),
      })
    )
    .mutation(async ({ input }) => {
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { rating: input.rating },
      });
      return { ok: true as const };
    }),

  setApplicationTags: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        tags: z.array(z.string().max(64)).max(20),
      })
    )
    .mutation(async ({ input }) => {
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { tags: input.tags as unknown as Prisma.InputJsonValue },
      });
      return { ok: true as const };
    }),

  addApplicationTag: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        tag: z.string().min(1).max(64),
      })
    )
    .mutation(async ({ input }) => {
      const app = await prisma.application.findUnique({
        where: { id: input.applicationId },
      });
      if (!app) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      const tags = parseTags(app.tags);
      const next = [...new Set([...tags, input.tag.trim()])].slice(0, 20);
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { tags: next as unknown as Prisma.InputJsonValue },
      });
      return { ok: true as const, tags: next };
    }),

  removeApplicationTag: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        tag: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const app = await prisma.application.findUnique({
        where: { id: input.applicationId },
      });
      if (!app) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      const tags = parseTags(app.tags).filter((t) => t !== input.tag);
      await prisma.application.update({
        where: { id: input.applicationId },
        data: { tags: tags as unknown as Prisma.InputJsonValue },
      });
      return { ok: true as const, tags };
    }),

  listInterviewNotes: recruitmentProcedure
    .input(z.object({ applicationId: z.string().uuid() }))
    .query(async ({ input }) => {
      return prisma.interviewNote.findMany({
        where: { applicationId: input.applicationId },
        include: {
          reviewer: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: [{ date: "desc" }, { id: "desc" }],
      });
    }),

  createInterviewNote: recruitmentProcedure
    .input(
      z.object({
        applicationId: z.string().uuid(),
        round: z.string().min(1).max(120),
        notes: z.string().min(1),
        date: z.coerce.date(),
        rating: z.number().int().min(1).max(5).optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const app = await prisma.application.findUnique({
        where: { id: input.applicationId },
      });
      if (!app) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      return prisma.interviewNote.create({
        data: {
          applicationId: input.applicationId,
          round: input.round,
          notes: input.notes,
          date: input.date,
          rating: input.rating ?? null,
          reviewerId: ctx.user.id,
        },
      });
    }),

  applicationTimeline: recruitmentProcedure
    .input(z.object({ applicationId: z.string().uuid() }))
    .query(async ({ input }) => {
      return prisma.auditLog.findMany({
        where: {
          entityType: "Application",
          entityId: input.applicationId,
        },
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });
    }),
});
