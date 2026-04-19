import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { format } from "date-fns";
import { Prisma } from "@prisma/client";
import {
  AuditAction,
  EmployeeStatus,
  EmploymentType,
  EmployeeWorkLocation,
  PayFrequency,
  ProbationDays,
  UserRole,
} from "@prisma/client";
import {
  createTRPCRouter,
  adminProcedure,
  managerProcedure,
  protectedProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import {
  materializeEmployeeOnboardingTasks,
  resolveOnboardingWorkflowId,
} from "@/lib/onboarding-materialize";
import { markOnboardingCompletionsForCompletedSnapshots } from "@/lib/onboarding-completion-sync";
import { sendTriggerEmail } from "@/lib/email/send-transactional";
import { createNotification } from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";
import { activeAdminUserIds } from "@/lib/notify-recipients";
const listInputSchema = z.object({
  search: z.string().optional(),
  departmentId: z.string().uuid().optional(),
  employmentType: z.nativeEnum(EmploymentType).optional(),
  status: z.nativeEnum(EmployeeStatus).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

const addressSchema = z
  .object({
    line1: z.string().optional(),
    line2: z.string().optional(),
    city: z.string().optional(),
    region: z.string().optional(),
    postalCode: z.string().optional(),
    country: z.string().optional(),
  })
  .optional();

const emergencySchema = z
  .object({
    name: z.string().optional(),
    phone: z.string().optional(),
    relationship: z.string().optional(),
  })
  .optional();

const bankSchema = z.record(z.string(), z.any()).optional();

function emergencyJsonFromScalars(
  name?: string | null,
  phone?: string | null,
  relationship?: string | null
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  const n = name?.trim() ?? "";
  const p = phone?.trim() ?? "";
  const r = relationship?.trim() ?? "";
  if (!n && !p && !r) return Prisma.JsonNull;
  return {
    ...(n ? { name: n } : {}),
    ...(p ? { phone: p } : {}),
    ...(r ? { relationship: r } : {}),
  };
}

function bankJsonFromScalars(
  account?: string | null,
  sort?: string | null
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  const a = account?.trim() ?? "";
  const s = sort?.trim() ?? "";
  if (!a && !s) return Prisma.JsonNull;
  return {
    ...(a ? { accountNumber: a } : {}),
    ...(s ? { sortCode: s } : {}),
  };
}

const createEmployeeSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  preferredName: z.string().optional(),
  email: z.string().email(),
  personalEmail: z.union([z.string().email(), z.literal("")]).optional(),
  phone: z.string().optional(),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.string().optional(),
  address: addressSchema,
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  emergencyContactRelationship: z.string().optional(),
  nationalId: z.string().optional(),
  ppsNumber: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankSortCode: z.string().optional(),
  bankDetails: bankSchema,
  visaType: z.string().optional(),
  visaExpiry: z.coerce.date().optional(),
  jobTitle: z.string().min(1),
  departmentId: z.string().uuid(),
  managerId: z.string().uuid().optional().nullable(),
  startDate: z.coerce.date(),
  contractEndDate: z.coerce.date().optional().nullable(),
  employmentType: z.nativeEnum(EmploymentType),
  hoursPerWeek: z.number().positive(),
  salary: z.number().nullable().optional(),
  payFrequency: z.nativeEnum(PayFrequency),
  workLocation: z.nativeEnum(EmployeeWorkLocation),
  probationDays: z.nativeEnum(ProbationDays),
  noticePeriod: z.string().optional(),
  userRole: z.nativeEnum(UserRole),
  sendInvite: z.boolean().default(true),
  onboardingWorkflowId: z.string().uuid().optional(),
});

const updateEmployeeSchema = z.object({
  id: z.string().uuid(),
  data: z.object({
      firstName: z.string().min(1).optional(),
      lastName: z.string().min(1).optional(),
      preferredName: z.string().optional().nullable(),
      email: z.string().email().optional(),
      personalEmail: z.string().email().optional().nullable(),
      phone: z.string().optional().nullable(),
      dateOfBirth: z.coerce.date().optional().nullable(),
      gender: z.string().optional().nullable(),
      address: addressSchema.nullable(),
      emergencyContactName: z.string().optional().nullable(),
      emergencyContactPhone: z.string().optional().nullable(),
      emergencyContactRelationship: z.string().optional().nullable(),
      nationalId: z.string().optional().nullable(),
      ppsNumber: z.string().optional().nullable(),
      bankAccountNumber: z.string().optional().nullable(),
      bankSortCode: z.string().optional().nullable(),
      bankDetails: bankSchema.nullable(),
      visaType: z.string().optional().nullable(),
      visaExpiry: z.coerce.date().optional().nullable(),
      jobTitle: z.string().min(1).optional(),
      departmentId: z.string().uuid().optional(),
      managerId: z.string().uuid().optional().nullable(),
      startDate: z.coerce.date().optional(),
      contractEndDate: z.coerce.date().optional().nullable(),
      employmentType: z.nativeEnum(EmploymentType).optional(),
      hoursPerWeek: z.number().positive().optional(),
      salary: z.number().nullable().optional(),
      payFrequency: z.nativeEnum(PayFrequency).optional(),
      workLocation: z.nativeEnum(EmployeeWorkLocation).optional(),
      probationDays: z.nativeEnum(ProbationDays).optional(),
      noticePeriod: z.string().optional().nullable(),
      status: z.nativeEnum(EmployeeStatus).optional(),
      avatarUrl: z.string().optional().nullable(),
    }),
});

const addDocumentSchema = z.object({
  employeeId: z.string().uuid(),
  name: z.string().min(1),
  category: z.string().min(1),
  fileUrl: z.string().url().or(z.string().min(1)),
});

export const myProfileUpdateSchema = z.object({
  preferredName: z.string().max(120).optional().nullable(),
  phone: z.string().optional().nullable(),
  personalEmail: z.union([z.string().email(), z.literal("")]).optional().nullable(),
  avatarUrl: z
    .string()
    .max(4096)
    .optional()
    .nullable()
    .refine(
      (s) =>
        s == null ||
        s === "" ||
        /^https?:\/\//i.test(s) ||
        s.startsWith("/"),
      "Invalid avatar URL"
    ),
  address: addressSchema.nullable(),
  emergencyContact: emergencySchema.nullable(),
});

export type MyProfileUpdateInput = z.infer<typeof myProfileUpdateSchema>;

export async function getSelfServiceEmployeeProfile(userId: string) {
  const e = await prisma.employee.findUnique({
    where: { userId },
    include: {
      department: true,
      manager: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          jobTitle: true,
          email: true,
        },
      },
      user: { select: { id: true, email: true, role: true } },
    },
  });
  if (!e) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "No employee profile linked to this account.",
    });
  }
  const {
    salary: _salary,
    nationalId: _nationalId,
    bankDetails: _bankDetails,
    ppsNumber: _pps,
    bankAccountNumber: _bac,
    bankSortCode: _bsc,
    ...rest
  } = e;
  const jsonEm = e.emergencyContact as Record<string, string> | null;
  const emergencyContact =
    e.emergencyContactName ||
    e.emergencyContactPhone ||
    e.emergencyContactRelationship ||
    jsonEm?.name ||
    jsonEm?.phone ||
    jsonEm?.relationship
      ? {
          name: e.emergencyContactName ?? jsonEm?.name ?? "",
          phone: e.emergencyContactPhone ?? jsonEm?.phone ?? "",
          relationship:
            e.emergencyContactRelationship ?? jsonEm?.relationship ?? "",
        }
      : null;
  const {
    emergencyContactName: _ecn,
    emergencyContactPhone: _ecp,
    emergencyContactRelationship: _ecr,
    emergencyContact: _ecj,
    ...safe
  } = rest;
  return {
    ...safe,
    emergencyContact,
    salary: null as typeof e.salary | null,
    nationalId: null as typeof e.nationalId | null,
    bankDetails: null as typeof e.bankDetails | null,
    ppsNumber: null as typeof e.ppsNumber | null,
    bankAccountNumber: null as typeof e.bankAccountNumber | null,
    bankSortCode: null as typeof e.bankSortCode | null,
  };
}

export async function updateSelfServiceEmployeeProfile(
  userId: string,
  input: MyProfileUpdateInput
) {
  const e = await prisma.employee.findUnique({
    where: { userId },
  });
  if (!e) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  const data: Prisma.EmployeeUpdateInput = {};
  if (input.preferredName !== undefined) {
    data.preferredName =
      input.preferredName === "" || input.preferredName === null
        ? null
        : input.preferredName.trim();
  }
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.personalEmail !== undefined) {
    data.personalEmail =
      input.personalEmail === "" ? null : input.personalEmail;
  }
  if (input.avatarUrl !== undefined) {
    data.avatarUrl = input.avatarUrl === "" ? null : input.avatarUrl;
  }
  if (input.address !== undefined) {
    data.address =
      input.address === null
        ? Prisma.JsonNull
        : (input.address as Prisma.InputJsonValue);
  }
  if (input.emergencyContact !== undefined) {
    if (input.emergencyContact === null) {
      data.emergencyContact = Prisma.JsonNull;
      data.emergencyContactName = null;
      data.emergencyContactPhone = null;
      data.emergencyContactRelationship = null;
    } else {
      const ec = input.emergencyContact;
      data.emergencyContact = ec as Prisma.InputJsonValue;
      data.emergencyContactName = ec?.name?.trim() || null;
      data.emergencyContactPhone = ec?.phone?.trim() || null;
      data.emergencyContactRelationship = ec?.relationship?.trim() || null;
    }
  }

  return prisma.employee.update({
    where: { id: e.id },
    data,
  });
}

async function nextEmployeeCode(): Promise<string> {
  const codes = await prisma.employee.findMany({
    select: { employeeCode: true },
  });
  let max = 0;
  for (const { employeeCode } of codes) {
    const m = /^EMP-(\d+)$/i.exec(employeeCode);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `EMP-${String(max + 1).padStart(4, "0")}`;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** True if the client payload explicitly includes this key (Zod omits undefined). */
function hasUpdatePayloadField(
  data: Record<string, unknown>,
  key: string
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined
  );
}

/**
 * Detect real field edits for audit + employment history. Fixes missed changes when
 * `!==` fails (e.g. trimming, null vs "", enum/string quirks).
 */
function employeeFieldChangedForAudit(
  field: string,
  oldVal: unknown,
  newVal: unknown
): boolean {
  switch (field) {
    case "jobTitle":
    case "firstName":
    case "lastName":
    case "preferredName":
    case "email":
    case "personalEmail":
    case "phone":
    case "gender":
    case "nationalId":
    case "ppsNumber":
    case "bankAccountNumber":
    case "bankSortCode":
    case "visaType":
    case "noticePeriod":
    case "avatarUrl":
    case "emergencyContactName":
    case "emergencyContactPhone":
    case "emergencyContactRelationship":
      return (
        String(oldVal ?? "").trim() !== String(newVal ?? "").trim()
      );
    case "departmentId":
    case "managerId":
      return String(oldVal ?? "") !== String(newVal ?? "");
    case "employmentType":
    case "status":
    case "payFrequency":
    case "workLocation":
    case "probationDays":
      return String(oldVal ?? "") !== String(newVal ?? "");
    default:
      return oldVal !== newVal;
  }
}

function formatSalaryForHistory(v: unknown): string {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return `€${n.toLocaleString()}`;
}

export const employeesRouter = createTRPCRouter({
  onboardingWorkflows: managerProcedure.query(() =>
    prisma.onboardingWorkflow.findMany({
      where: { active: true },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    })
  ),

  list: managerProcedure.input(listInputSchema).query(async ({ input }) => {
    const {
      search,
      departmentId,
      employmentType,
      status,
      page,
      pageSize,
    } = input;
    const where: Prisma.EmployeeWhereInput = {
      AND: [
        search
          ? {
              OR: [
                {
                  firstName: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                {
                  lastName: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                {
                  email: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                {
                  jobTitle: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
              ],
            }
          : {},
        departmentId ? { departmentId } : {},
        employmentType ? { employmentType } : {},
        status ? { status } : {},
      ],
    };

    const [total, rows] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          email: true,
          jobTitle: true,
          employmentType: true,
          startDate: true,
          status: true,
          avatarUrl: true,
          department: { select: { id: true, name: true } },
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
    ]);

    return {
      items: rows,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }),

  byId: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const e = await prisma.employee.findUnique({
        where: { id: input.id },
        include: {
          department: true,
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              jobTitle: true,
            },
          },
          user: { select: { id: true, email: true, role: true, status: true } },
          leaveRequests: {
            take: 50,
            orderBy: { createdAt: "desc" },
            include: {
              leaveType: true,
              approvedBy: { select: { email: true } },
            },
          },
          generatedDocuments: {
            orderBy: { createdAt: "desc" },
            include: {
              author: { select: { email: true } },
            },
          },
          performanceReviews: {
            orderBy: { createdAt: "desc" },
            include: {
              reviewer: { select: { email: true } },
            },
          },
          goals: {
            orderBy: { createdAt: "desc" },
            include: { author: { select: { email: true } } },
          },
        },
      });
      if (!e) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found" });
      }

      if (ctx.user.role === "manager") {
        const me = await prisma.employee.findUnique({
          where: { userId: ctx.user.id },
          select: { id: true },
        });
        if (!me || e.managerId !== me.id) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You can only view your direct reports.",
          });
        }
      }

      const auditLogs =
        ctx.user.role === "admin"
          ? await prisma.auditLog.findMany({
              where: {
                entityId: input.id,
                entityType: { in: ["Employee", "employee"] },
              },
              orderBy: { createdAt: "desc" },
              take: 100,
              include: { user: { select: { email: true } } },
            })
          : [];

      const leaveTypes = await prisma.leaveType.findMany({
        orderBy: { name: "asc" },
      });

      const yearStart = new Date(new Date().getFullYear(), 0, 1);
      const balances = await Promise.all(
        leaveTypes.map(async (lt) => {
          const used = await prisma.leaveRequest.aggregate({
            where: {
              employeeId: input.id,
              leaveTypeId: lt.id,
              status: "APPROVED",
              startDate: { gte: yearStart },
            },
            _sum: { workingDays: true },
          });
          const taken = Number(used._sum.workingDays ?? 0);
          const total = Number(lt.annualAllowance);
          return {
            leaveTypeId: lt.id,
            name: lt.name,
            remaining: Math.max(0, total - taken),
            total,
            colorHex: lt.colorHex,
          };
        })
      );

      const isAdmin = ctx.user.role === "admin";
      const {
        salary,
        nationalId,
        bankDetails,
        ppsNumber,
        bankAccountNumber,
        bankSortCode,
        ...rest
      } = e;
      const shaped = {
        ...rest,
        salary: isAdmin ? salary : null,
        nationalId: isAdmin ? nationalId : null,
        bankDetails: isAdmin ? bankDetails : null,
        ppsNumber: isAdmin ? ppsNumber : null,
        bankAccountNumber: isAdmin ? bankAccountNumber : null,
        bankSortCode: isAdmin ? bankSortCode : null,
        auditLogs,
        leaveBalances: balances,
      };

      return shaped;
    }),

  getHistory: managerProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const e = await prisma.employee.findUnique({
        where: { id: input.employeeId },
        select: { id: true, managerId: true },
      });
      if (!e) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Employee not found",
        });
      }
      if (ctx.user.role === "manager") {
        const me = await prisma.employee.findUnique({
          where: { userId: ctx.user.id },
          select: { id: true },
        });
        if (!me || e.managerId !== me.id) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You can only view your direct reports.",
          });
        }
      }

      return prisma.employmentHistory.findMany({
        where: { employeeId: input.employeeId },
        orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
      });
    }),

  create: managerProcedure
    .input(createEmployeeSchema)
    .mutation(async ({ ctx, input }) => {
      const emailTaken = await prisma.user.findUnique({
        where: { email: input.email.trim().toLowerCase() },
      });
      if (emailTaken) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A user with this email already exists",
        });
      }

      const bcrypt = (await import("bcryptjs")).default;
      const { randomUUID } = await import("crypto");
      const tempPassword = await bcrypt.hash(
        `${randomUUID()}${Date.now()}`,
        12
      );

      const employeeCode = await nextEmployeeCode();
      const isAdminCreate = ctx.user.role === "admin";

      const employee = await prisma.$transaction(async (tx) => {
        const resolvedWorkflowId = await resolveOnboardingWorkflowId(
          tx,
          input.departmentId,
          input.onboardingWorkflowId ?? null
        );

        const user = await tx.user.create({
          data: {
            email: input.email.trim().toLowerCase(),
            passwordHash: tempPassword,
            role: input.userRole,
            status: "ACTIVE",
          },
        });

        const emergJson = emergencyJsonFromScalars(
          input.emergencyContactName,
          input.emergencyContactPhone,
          input.emergencyContactRelationship
        );
        let bankDetailsVal: Prisma.InputJsonValue | typeof Prisma.JsonNull =
          Prisma.JsonNull;
        if (isAdminCreate) {
          if (
            input.bankDetails &&
            typeof input.bankDetails === "object" &&
            Object.keys(input.bankDetails).length > 0
          ) {
            bankDetailsVal = input.bankDetails as Prisma.InputJsonValue;
          } else {
            bankDetailsVal = bankJsonFromScalars(
              input.bankAccountNumber,
              input.bankSortCode
            );
          }
        }

        const emp = await tx.employee.create({
          data: {
            userId: user.id,
            employeeCode,
            firstName: input.firstName,
            lastName: input.lastName,
            preferredName: input.preferredName || null,
            email: input.email.trim().toLowerCase(),
            personalEmail: input.personalEmail || null,
            phone: input.phone || null,
            dateOfBirth: input.dateOfBirth ?? null,
            gender: input.gender || null,
            address: input.address
              ? (input.address as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            emergencyContactName:
              input.emergencyContactName?.trim() || null,
            emergencyContactPhone:
              input.emergencyContactPhone?.trim() || null,
            emergencyContactRelationship:
              input.emergencyContactRelationship?.trim() || null,
            emergencyContact:
              emergJson === Prisma.JsonNull
                ? Prisma.JsonNull
                : (emergJson as Prisma.InputJsonValue),
            nationalId: isAdminCreate ? input.nationalId?.trim() || null : null,
            ppsNumber: isAdminCreate ? input.ppsNumber?.trim() || null : null,
            bankAccountNumber: isAdminCreate
              ? input.bankAccountNumber?.trim() || null
              : null,
            bankSortCode: isAdminCreate
              ? input.bankSortCode?.trim() || null
              : null,
            bankDetails: bankDetailsVal,
            visaType: input.visaType || null,
            visaExpiry: input.visaExpiry ?? null,
            jobTitle: input.jobTitle,
            departmentId: input.departmentId,
            managerId: input.managerId ?? null,
            startDate: input.startDate,
            contractEndDate: input.contractEndDate ?? null,
            employmentType: input.employmentType,
            hoursPerWeek: new Prisma.Decimal(input.hoursPerWeek),
            salary:
              isAdminCreate && input.salary != null
                ? new Prisma.Decimal(input.salary)
                : null,
            payFrequency: input.payFrequency,
            workLocation: input.workLocation,
            probationDays: input.probationDays,
            noticePeriod: input.noticePeriod || null,
            status: "ACTIVE",
            onboardingProgress: resolvedWorkflowId
              ? ({ workflowId: resolvedWorkflowId } as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            onboardingWorkflowId: resolvedWorkflowId ?? null,
          },
        });

        if (resolvedWorkflowId) {
          const wfTasks = await tx.onboardingTask.findMany({
            where: { workflowId: resolvedWorkflowId },
            select: { id: true },
          });
          if (wfTasks.length) {
            await tx.onboardingTaskCompletion.createMany({
              data: wfTasks.map((t) => ({
                employeeId: emp.id,
                taskId: t.id,
                completed: false,
              })),
              skipDuplicates: true,
            });
          }
          await materializeEmployeeOnboardingTasks(
            tx,
            emp.id,
            resolvedWorkflowId
          );
        }

        return emp;
      });

      if (employee.onboardingWorkflowId) {
        await markOnboardingCompletionsForCompletedSnapshots(employee.id);
      }

      try {
        await ctx.prisma.auditLog.create({
          data: {
            userId: ctx.session?.user?.id ?? null,
            action: AuditAction.CREATE,
            entityType: "employee",
            entityId: employee.id,
            metadata: {
              employeeName: `${input.firstName} ${input.lastName}`,
            },
          },
        });
      } catch (e) {
        console.warn("Audit log skipped:", e);
      }

      const assignedWfId = (
        employee.onboardingProgress as { workflowId?: string } | null
      )?.workflowId;
      if (assignedWfId && input.userRole === UserRole.EMPLOYEE) {
        const base =
          process.env.NEXTAUTH_URL?.replace(/\/$/, "") ||
          (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
          "http://localhost:3000";
        void sendTriggerEmail({
          trigger: "onboarding_welcome",
          to: employee.email,
          props: {
            firstName: input.firstName.trim(),
            startDate: format(input.startDate, "EEEE, d MMMM yyyy"),
            onboardingUrl: `${base}/onboarding`,
          },
        });
      }

      const adminIds = await activeAdminUserIds();
      for (const uid of adminIds) {
        await createNotification({
          userId: uid,
          type: NOTIFICATION_TYPES.EMPLOYEE_CREATED,
          title: "New employee created",
          message: `${employee.firstName} ${employee.lastName} (${employee.employeeCode}) joined as ${input.jobTitle}.`,
          linkUrl: `/people/employees/${employee.id}`,
          entityType: "Employee",
          entityId: employee.id,
          actorId: ctx.user.id,
        });
      }

      return {
        id: employee.id,
        employeeCode: employee.employeeCode,
        sendInvite: input.sendInvite,
      };
    }),

  update: managerProcedure
    .input(updateEmployeeSchema)
    .mutation(async ({ ctx, input }) => {
      const priorEmployee = await prisma.employee.findUnique({
        where: { id: input.id },
        include: {
          department: { select: { name: true } },
        },
      });
      if (!priorEmployee) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const { data } = input;
      const dataRecord = data as Record<string, unknown>;

      let newDepartmentDisplayName: string | null = null;
      if (
        data.departmentId !== undefined &&
        data.departmentId !== priorEmployee.departmentId
      ) {
        const nd = await prisma.department.findUnique({
          where: { id: data.departmentId },
          select: { name: true },
        });
        newDepartmentDisplayName = nd?.name ?? data.departmentId;
      }
      if (
        data.nationalId !== undefined &&
        ctx.user.role !== "admin"
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "National ID updates are admin-only",
        });
      }
      if (
        data.ppsNumber !== undefined &&
        ctx.user.role !== "admin"
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "PPS number updates are admin-only",
        });
      }
      if (
        (data.bankAccountNumber !== undefined ||
          data.bankSortCode !== undefined) &&
        ctx.user.role !== "admin"
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Bank field updates are admin-only",
        });
      }
      const scalarKeys = [
        "firstName",
        "lastName",
        "preferredName",
        "email",
        "personalEmail",
        "phone",
        "gender",
        "nationalId",
        "ppsNumber",
        "bankAccountNumber",
        "bankSortCode",
        "emergencyContactName",
        "emergencyContactPhone",
        "emergencyContactRelationship",
        "visaType",
        "noticePeriod",
        "jobTitle",
        "departmentId",
        "managerId",
        "employmentType",
        "payFrequency",
        "workLocation",
        "probationDays",
        "status",
        "avatarUrl",
      ] as const;

      const changes: { field: string; oldValue: unknown; newValue: unknown }[] =
        [];

      for (const key of scalarKeys) {
        if (
          (key === "nationalId" ||
            key === "ppsNumber" ||
            key === "bankAccountNumber" ||
            key === "bankSortCode") &&
          ctx.user.role !== "admin"
        ) {
          continue;
        }
        if (!hasUpdatePayloadField(dataRecord, key)) continue;
        const nv = dataRecord[key];
        const ov = priorEmployee[key as keyof typeof priorEmployee];
        if (employeeFieldChangedForAudit(key, ov, nv)) {
          changes.push({ field: key, oldValue: ov, newValue: nv });
        }
      }

      if (data.dateOfBirth !== undefined) {
        const ov = priorEmployee.dateOfBirth?.toISOString() ?? null;
        const nv = data.dateOfBirth?.toISOString() ?? null;
        if (ov !== nv) {
          changes.push({ field: "dateOfBirth", oldValue: ov, newValue: nv });
        }
      }
      if (data.startDate !== undefined) {
        const ov = priorEmployee.startDate.toISOString();
        const nv = data.startDate.toISOString();
        if (ov !== nv) {
          changes.push({ field: "startDate", oldValue: ov, newValue: nv });
        }
      }
      if (data.contractEndDate !== undefined) {
        const ov = priorEmployee.contractEndDate?.toISOString() ?? null;
        const nv = data.contractEndDate?.toISOString() ?? null;
        if (ov !== nv) {
          changes.push({
            field: "contractEndDate",
            oldValue: ov,
            newValue: nv,
          });
        }
      }
      if (data.visaExpiry !== undefined) {
        const ov = priorEmployee.visaExpiry?.toISOString() ?? null;
        const nv = data.visaExpiry?.toISOString() ?? null;
        if (ov !== nv) {
          changes.push({ field: "visaExpiry", oldValue: ov, newValue: nv });
        }
      }
      if (data.hoursPerWeek !== undefined) {
        const ov = Number(priorEmployee.hoursPerWeek);
        if (ov !== data.hoursPerWeek) {
          changes.push({
            field: "hoursPerWeek",
            oldValue: ov,
            newValue: data.hoursPerWeek,
          });
        }
      }
      if (data.salary !== undefined) {
        if (ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Salary updates are admin-only" });
        }
        const ov =
          priorEmployee.salary != null
            ? Number(priorEmployee.salary)
            : null;
        const nv = data.salary != null ? Number(data.salary) : null;
        if (ov !== nv) {
          changes.push({ field: "salary", oldValue: ov, newValue: nv });
        }
      }
      if (data.address !== undefined) {
        if (!jsonEqual(priorEmployee.address, data.address)) {
          changes.push({
            field: "address",
            oldValue: priorEmployee.address,
            newValue: data.address,
          });
        }
      }
      if (data.bankDetails !== undefined) {
        if (ctx.user.role !== "admin") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Bank details updates are admin-only",
          });
        }
        if (!jsonEqual(priorEmployee.bankDetails, data.bankDetails)) {
          changes.push({
            field: "bankDetails",
            oldValue: priorEmployee.bankDetails,
            newValue: data.bankDetails,
          });
        }
      }
      const updateData: Prisma.EmployeeUpdateInput = {};
      if (data.firstName !== undefined) updateData.firstName = data.firstName;
      if (data.lastName !== undefined) updateData.lastName = data.lastName;
      if (data.preferredName !== undefined)
        updateData.preferredName = data.preferredName;
      if (data.email !== undefined) updateData.email = data.email;
      if (data.personalEmail !== undefined)
        updateData.personalEmail = data.personalEmail;
      if (data.phone !== undefined) updateData.phone = data.phone;
      if (data.dateOfBirth !== undefined)
        updateData.dateOfBirth = data.dateOfBirth;
      if (data.gender !== undefined) updateData.gender = data.gender;
      if (data.nationalId !== undefined && ctx.user.role === "admin") {
        updateData.nationalId = data.nationalId;
      }
      if (data.visaType !== undefined) updateData.visaType = data.visaType;
      if (data.visaExpiry !== undefined)
        updateData.visaExpiry = data.visaExpiry;
      if (data.jobTitle !== undefined) updateData.jobTitle = data.jobTitle;
      if (data.noticePeriod !== undefined)
        updateData.noticePeriod = data.noticePeriod;
      if (data.startDate !== undefined) updateData.startDate = data.startDate;
      if (data.contractEndDate !== undefined)
        updateData.contractEndDate = data.contractEndDate;
      if (data.hoursPerWeek !== undefined)
        updateData.hoursPerWeek = new Prisma.Decimal(data.hoursPerWeek);
      if (data.salary !== undefined && ctx.user.role === "admin") {
        updateData.salary =
          data.salary == null ? null : new Prisma.Decimal(data.salary);
      }
      if (data.payFrequency !== undefined)
        updateData.payFrequency = data.payFrequency;
      if (data.workLocation !== undefined)
        updateData.workLocation = data.workLocation;
      if (data.probationDays !== undefined)
        updateData.probationDays = data.probationDays;
      if (data.employmentType !== undefined)
        updateData.employmentType = data.employmentType;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl;
      if (data.address !== undefined) {
        updateData.address =
          data.address === null
            ? Prisma.JsonNull
            : (data.address as Prisma.InputJsonValue);
      }
      if (data.emergencyContactName !== undefined) {
        updateData.emergencyContactName = data.emergencyContactName;
      }
      if (data.emergencyContactPhone !== undefined) {
        updateData.emergencyContactPhone = data.emergencyContactPhone;
      }
      if (data.emergencyContactRelationship !== undefined) {
        updateData.emergencyContactRelationship =
          data.emergencyContactRelationship;
      }
      if (
        data.emergencyContactName !== undefined ||
        data.emergencyContactPhone !== undefined ||
        data.emergencyContactRelationship !== undefined
      ) {
        const nextName =
          data.emergencyContactName !== undefined
            ? data.emergencyContactName
            : priorEmployee.emergencyContactName;
        const nextPhone =
          data.emergencyContactPhone !== undefined
            ? data.emergencyContactPhone
            : priorEmployee.emergencyContactPhone;
        const nextRel =
          data.emergencyContactRelationship !== undefined
            ? data.emergencyContactRelationship
            : priorEmployee.emergencyContactRelationship;
        const emergJson = emergencyJsonFromScalars(nextName, nextPhone, nextRel);
        updateData.emergencyContact =
          emergJson === Prisma.JsonNull
            ? Prisma.JsonNull
            : (emergJson as Prisma.InputJsonValue);
      }
      if (data.ppsNumber !== undefined && ctx.user.role === "admin") {
        updateData.ppsNumber = data.ppsNumber;
      }
      if (data.bankAccountNumber !== undefined && ctx.user.role === "admin") {
        updateData.bankAccountNumber = data.bankAccountNumber;
      }
      if (data.bankSortCode !== undefined && ctx.user.role === "admin") {
        updateData.bankSortCode = data.bankSortCode;
      }
      if (data.bankDetails !== undefined && ctx.user.role === "admin") {
        updateData.bankDetails =
          data.bankDetails === null
            ? Prisma.JsonNull
            : (data.bankDetails as Prisma.InputJsonValue);
      } else if (
        ctx.user.role === "admin" &&
        (data.bankAccountNumber !== undefined ||
          data.bankSortCode !== undefined)
      ) {
        const nextAcct =
          data.bankAccountNumber !== undefined
            ? data.bankAccountNumber
            : priorEmployee.bankAccountNumber;
        const nextSort =
          data.bankSortCode !== undefined
            ? data.bankSortCode
            : priorEmployee.bankSortCode;
        const bankJ = bankJsonFromScalars(nextAcct, nextSort);
        updateData.bankDetails =
          bankJ === Prisma.JsonNull
            ? Prisma.JsonNull
            : (bankJ as Prisma.InputJsonValue);
      }
      if (data.departmentId !== undefined) {
        updateData.department = { connect: { id: data.departmentId } };
      }
      if (data.managerId !== undefined) {
        updateData.manager =
          data.managerId === null
            ? { disconnect: true }
            : { connect: { id: data.managerId } };
      }

      const existingEmployee = await prisma.employee.findUnique({
        where: { id: input.id },
        include: { department: true },
      });
      if (!existingEmployee) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const updated = await prisma.employee.update({
        where: { id: input.id },
        data: updateData,
      });

      console.log("HISTORY DEBUG", {
        existingJobTitle: existingEmployee.jobTitle,
        newJobTitle: data.jobTitle,
        existingDeptId: existingEmployee.departmentId,
        newDeptId: data.departmentId,
        existingStatus: existingEmployee.status,
        newStatus: data.status,
      });

      if (data.email !== undefined && data.email !== existingEmployee.email) {
        await prisma.user.update({
          where: { id: existingEmployee.userId },
          data: { email: data.email.trim().toLowerCase() },
        });
      }

      if (changes.length > 0) {
        try {
          await ctx.prisma.auditLog.create({
            data: {
              userId: ctx.session?.user?.id ?? null,
              action: AuditAction.UPDATE,
              entityType: "employee",
              entityId: input.id,
              metadata: { changes } as Prisma.InputJsonValue,
            },
          });
        } catch (e) {
          console.warn("Audit log skipped:", e);
        }
      }

      const effectiveDate = new Date();

      if (data.jobTitle !== undefined) {
        const oldJ = String(existingEmployee.jobTitle ?? "").trim();
        const newJ = String(data.jobTitle ?? "").trim();
        if (oldJ !== newJ) {
          try {
            await prisma.employmentHistory.create({
              data: {
                employeeId: input.id,
                changeType: "role_change",
                previousValue: oldJ.length > 0 ? oldJ : null,
                newValue: newJ,
                effectiveDate,
                changedBy: null,
              },
            });
          } catch (err) {
            console.error("HISTORY CREATE FAILED", err);
          }
        }
      }

      if (data.salary !== undefined && ctx.user.role === "admin") {
        const oldS =
          existingEmployee.salary != null
            ? Number(existingEmployee.salary)
            : null;
        const newS = data.salary != null ? Number(data.salary) : null;
        if (oldS !== newS) {
          try {
            await prisma.employmentHistory.create({
              data: {
                employeeId: input.id,
                changeType: "salary_change",
                previousValue: formatSalaryForHistory(oldS),
                newValue: formatSalaryForHistory(newS),
                effectiveDate,
                changedBy: null,
              },
            });
          } catch (err) {
            console.error("HISTORY CREATE FAILED", err);
          }
        }
      }

      if (data.departmentId !== undefined) {
        const oldId = String(existingEmployee.departmentId ?? "");
        const newId = String(data.departmentId ?? "");
        if (oldId !== newId) {
          const newDeptName =
            newDepartmentDisplayName ??
            (
              await prisma.department.findUnique({
                where: { id: data.departmentId },
                select: { name: true },
              })
            )?.name ??
            data.departmentId;
          try {
            await prisma.employmentHistory.create({
              data: {
                employeeId: input.id,
                changeType: "department_change",
                previousValue:
                  existingEmployee.department?.name ?? "—",
                newValue: newDeptName,
                effectiveDate,
                changedBy: null,
              },
            });
          } catch (err) {
            console.error("HISTORY CREATE FAILED", err);
          }
        }
      }

      if (data.status !== undefined) {
        if (String(existingEmployee.status) !== String(data.status)) {
          try {
            await prisma.employmentHistory.create({
              data: {
                employeeId: input.id,
                changeType: "status_change",
                previousValue: String(existingEmployee.status),
                newValue: String(data.status),
                effectiveDate,
                changedBy: null,
              },
            });
          } catch (err) {
            console.error("HISTORY CREATE FAILED", err);
          }
        }
      }

      return updated;
    }),

  deactivate: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.employee.findUnique({
        where: { id: input.id },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await prisma.employee.update({
        where: { id: input.id },
        data: { status: EmployeeStatus.INACTIVE },
      });
      await prisma.user.update({
        where: { id: existing.userId },
        data: { status: "INACTIVE" },
      });
      try {
        await prisma.employmentHistory.create({
          data: {
            employeeId: input.id,
            changeType: "status_change",
            previousValue: existing.status,
            newValue: EmployeeStatus.INACTIVE,
            effectiveDate: new Date(),
            changedBy: null,
          },
        });
      } catch (e) {
        console.warn("Employment history skipped:", e);
      }
      try {
        await ctx.prisma.auditLog.create({
          data: {
            userId: ctx.session?.user?.id ?? null,
            action: AuditAction.UPDATE,
            entityType: "employee",
            entityId: input.id,
            metadata: {
              changes: [
                {
                  field: "status",
                  oldValue: existing.status,
                  newValue: EmployeeStatus.INACTIVE,
                },
              ],
            } as Prisma.InputJsonValue,
          },
        });
      } catch (e) {
        console.warn("Audit log skipped:", e);
      }
      return { ok: true as const };
    }),

  terminate: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        terminationCategory: z.enum(["VOLUNTARY", "INVOLUNTARY"]).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.employee.findUnique({
        where: { id: input.id },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await prisma.employee.update({
        where: { id: input.id },
        data: { status: EmployeeStatus.TERMINATED },
      });
      await prisma.user.update({
        where: { id: existing.userId },
        data: { status: "INACTIVE" },
      });
      try {
        await prisma.employmentHistory.create({
          data: {
            employeeId: input.id,
            changeType: "status_change",
            previousValue: existing.status,
            newValue: EmployeeStatus.TERMINATED,
            effectiveDate: new Date(),
            notes: input.terminationCategory
              ? `Termination: ${input.terminationCategory}`
              : null,
            changedBy: null,
          },
        });
      } catch (e) {
        console.warn("Employment history skipped:", e);
      }
      try {
        await ctx.prisma.auditLog.create({
          data: {
            userId: ctx.session?.user?.id ?? null,
            action: AuditAction.UPDATE,
            entityType: "employee",
            entityId: input.id,
            metadata: {
              changes: [
                {
                  field: "status",
                  oldValue: existing.status,
                  newValue: EmployeeStatus.TERMINATED,
                },
              ],
              terminationCategory: input.terminationCategory ?? "UNKNOWN",
            } as Prisma.InputJsonValue,
          },
        });
      } catch (e) {
        console.warn("Audit log skipped:", e);
      }
      return { ok: true as const };
    }),

  addDocument: managerProcedure
    .input(addDocumentSchema)
    .mutation(async ({ ctx, input }) => {
      const emp = await prisma.employee.findUnique({
        where: { id: input.employeeId },
      });
      if (!emp) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      const doc = await prisma.generatedDocument.create({
        data: {
          employeeId: input.employeeId,
          name: input.name,
          category: input.category,
          fileUrl: input.fileUrl,
          generatedBy: ctx.session.user.id,
        },
      });
      try {
        await ctx.prisma.auditLog.create({
          data: {
            userId: ctx.session?.user?.id ?? null,
            action: AuditAction.CREATE,
            entityType: "generated_document",
            entityId: doc.id,
            metadata: {
              employeeId: input.employeeId,
              name: input.name,
            } as Prisma.InputJsonValue,
          },
        });
      } catch (e) {
        console.warn("Audit log skipped:", e);
      }
      return doc;
    }),

  deleteDocument: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await prisma.generatedDocument.delete({
        where: { id: input.id },
      });
      try {
        await ctx.prisma.auditLog.create({
          data: {
            userId: ctx.session?.user?.id ?? null,
            action: AuditAction.DELETE,
            entityType: "generated_document",
            entityId: input.id,
          },
        });
      } catch (e) {
        console.warn("Audit log skipped:", e);
      }
      return { ok: true as const };
    }),

  managersForSelect: managerProcedure.query(() =>
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 500,
    })
  ),

  listDirectReports: managerProcedure
    .input(
      z.object({
        search: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!me) {
        return {
          items: [] as const,
          total: 0,
          page: input.page,
          pageSize: input.pageSize,
          totalPages: 1,
        };
      }

      const search = input.search?.trim();
      const where: Prisma.EmployeeWhereInput = {
        managerId: me.id,
        ...(search
          ? {
              OR: [
                {
                  firstName: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                {
                  lastName: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
                {
                  employeeCode: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
              ],
            }
          : {}),
      };

      const [total, rows] = await Promise.all([
        prisma.employee.count({ where }),
        prisma.employee.findMany({
          where,
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            email: true,
            jobTitle: true,
            employmentType: true,
            startDate: true,
            status: true,
            avatarUrl: true,
            probationDays: true,
            department: { select: { id: true, name: true } },
            manager: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        }),
      ]);

      return {
        items: rows,
        total,
        page: input.page,
        pageSize: input.pageSize,
        totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
      };
    }),

  getMyProfile: protectedProcedure.query(async ({ ctx }) => {
    return getSelfServiceEmployeeProfile(ctx.user.id);
  }),

  updateMyProfile: protectedProcedure
    .input(myProfileUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      return updateSelfServiceEmployeeProfile(ctx.user.id, input);
    }),

  myDashboard: protectedProcedure.query(async ({ ctx }) => {
    const emp = await prisma.employee.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!emp) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "No employee profile linked to this account.",
      });
    }

    const today = new Date();

    const upcomingApprovedLeave = await prisma.leaveRequest.findMany({
      where: {
        employeeId: emp.id,
        status: "APPROVED",
        endDate: { gte: today },
      },
      orderBy: { startDate: "asc" },
      take: 5,
      include: { leaveType: true },
    });

    const nextReview = await prisma.performanceReview.findFirst({
      where: {
        employeeId: emp.id,
        status: { not: "COMPLETE" },
      },
      orderBy: { periodStart: "asc" },
      select: {
        id: true,
        type: true,
        periodStart: true,
        periodEnd: true,
        status: true,
      },
    });

    const pendingSignatures = await prisma.generatedDocument.count({
      where: {
        employeeId: emp.id,
        signatureStatus: "PENDING",
      },
    });

    return {
      upcomingApprovedLeave,
      nextReview,
      pendingSignatures,
    };
  }),

  /** Flat employee rows for org chart (build tree client-side: roots = no manager). */
  orgChartFlat: managerProcedure
    .input(
      z
        .object({
          departmentId: z.string().uuid().optional(),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const deptId = input?.departmentId;
      return prisma.employee.findMany({
        where: {
          status: EmployeeStatus.ACTIVE,
          ...(deptId ? { departmentId: deptId } : {}),
        },
        select: {
          id: true,
          managerId: true,
          firstName: true,
          lastName: true,
          jobTitle: true,
          avatarUrl: true,
          department: { select: { id: true, name: true } },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      });
    }),
});
