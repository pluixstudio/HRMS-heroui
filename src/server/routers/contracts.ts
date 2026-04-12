import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createTRPCRouter,
  protectedProcedure,
  adminProcedure,
  managerProcedure,
} from "@/server/trpc";
import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getEmployeeDocumentAccessDeniedReason } from "@/lib/employee-document-access";
import { assertValidOptionalDataUrl } from "@/lib/data-url";

const CONTRACT_TYPES = [
  "full_time",
  "part_time",
  "fixed_term",
  "contractor",
] as const;

const CONTRACT_STATUSES = [
  "draft",
  "sent",
  "partially_signed",
  "signed",
] as const;

const contractTypeSchema = z.enum(CONTRACT_TYPES);
const contractStatusSchema = z.enum(CONTRACT_STATUSES);

const NEXT_STATUS: Record<string, (typeof CONTRACT_STATUSES)[number] | null> =
  {
    draft: "sent",
    sent: "partially_signed",
    partially_signed: "signed",
    signed: null,
  };

async function assertManagerOrAdminEmployeeAccess(
  user: NonNullable<Session["user"]>,
  employeeId: string
) {
  if (user.role === "admin") return;
  if (user.role === "manager") {
    const me = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { managerId: true },
    });
    if (!me || !emp || emp.managerId !== me.id) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You can only manage contracts for your direct reports.",
      });
    }
    return;
  }
  throw new TRPCError({ code: "FORBIDDEN" });
}

async function managerContractWhere(
  userId: string
): Promise<Prisma.ContractWhereInput | null> {
  const me = await prisma.employee.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!me) return null;
  return { employee: { managerId: me.id } };
}

export const contractsRouter = createTRPCRouter({
  list: managerProcedure
    .input(
      z.object({
        status: contractStatusSchema.optional(),
        employeeId: z.string().uuid().optional(),
        contractType: contractTypeSchema.optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const andParts: Prisma.ContractWhereInput[] = [];
      if (input.status) andParts.push({ status: input.status });
      if (input.employeeId) andParts.push({ employeeId: input.employeeId });
      if (input.contractType) andParts.push({ contractType: input.contractType });

      if (ctx.user.role === "manager") {
        const mgr = await managerContractWhere(ctx.user.id);
        if (!mgr) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        andParts.push(mgr);
      }

      const where: Prisma.ContractWhereInput =
        andParts.length > 0 ? { AND: andParts } : {};

      const rows = await prisma.contract.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          contractType: true,
          status: true,
          sentAt: true,
          signedAt: true,
          startDate: true,
          endDate: true,
          createdAt: true,
          fileUrl: true,
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
              email: true,
            },
          },
        },
      });
      return rows.map(({ fileUrl, ...rest }) => ({
        ...rest,
        hasFile: Boolean(fileUrl && fileUrl.length > 0),
      }));
    }),

  byEmployee: managerProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
      const reason = await getEmployeeDocumentAccessDeniedReason(
        ctx.user,
        input.employeeId
      );
      if (reason) {
        throw new TRPCError({ code: "FORBIDDEN", message: reason });
      }

      const rows = await prisma.contract.findMany({
        where: { employeeId: input.employeeId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          contractType: true,
          status: true,
          sentAt: true,
          signedAt: true,
          startDate: true,
          endDate: true,
          notes: true,
          createdAt: true,
          fileUrl: true,
        },
      });
      return rows.map(({ fileUrl, ...rest }) => ({
        ...rest,
        hasFile: Boolean(fileUrl && fileUrl.length > 0),
      }));
    }),

  create: managerProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        title: z.string().min(1).max(500),
        contractType: contractTypeSchema,
        startDate: z.coerce.date().optional().nullable(),
        endDate: z.coerce.date().optional().nullable(),
        notes: z.string().max(8000).optional().nullable(),
        fileUrl: z.string().max(30_000_000).optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
      await assertManagerOrAdminEmployeeAccess(ctx.user, input.employeeId);
      assertValidOptionalDataUrl(input.fileUrl ?? undefined);

      return prisma.contract.create({
        data: {
          employeeId: input.employeeId,
          title: input.title.trim(),
          contractType: input.contractType,
          status: "draft",
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          notes: input.notes?.trim() || null,
          fileUrl: input.fileUrl?.trim() || null,
          createdById: ctx.user.id,
        },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
      });
    }),

  updateStatus: managerProcedure
    .input(
      z.object({
        id: z.string().min(1),
        status: contractStatusSchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      const contract = await prisma.contract.findUnique({
        where: { id: input.id },
        include: {
          employee: { select: { id: true } },
        },
      });
      if (!contract) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
      await assertManagerOrAdminEmployeeAccess(ctx.user, contract.employee.id);

      const current = contract.status;
      const expectedNext = NEXT_STATUS[current];
      if (expectedNext == null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Contract is already fully signed.",
        });
      }
      if (input.status !== expectedNext) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Status can only advance to "${expectedNext}" from "${current}".`,
        });
      }

      const data: Prisma.ContractUpdateInput = { status: input.status };
      if (input.status === "sent") {
        data.sentAt = contract.sentAt ?? new Date();
      }
      if (input.status === "signed") {
        data.signedAt = contract.signedAt ?? new Date();
      }

      return prisma.contract.update({
        where: { id: input.id },
        data,
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const c = await prisma.contract.findUnique({ where: { id: input.id } });
      if (!c) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await prisma.contract.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),
});
