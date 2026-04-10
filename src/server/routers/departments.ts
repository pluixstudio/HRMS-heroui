import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createTRPCRouter,
  adminProcedure,
  managerProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  name: z.string().min(1),
  code: z.string().optional().nullable(),
  headEmployeeId: z.string().uuid().optional().nullable(),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).optional(),
  code: z.string().optional().nullable(),
  headEmployeeId: z.string().uuid().optional().nullable(),
});

export const departmentsRouter = createTRPCRouter({
  list: managerProcedure.query(async () => {
    const rows = await prisma.department.findMany({
      orderBy: { name: "asc" },
      include: {
        headEmployee: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: { select: { employees: true } },
      },
    });
    return rows.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      headEmployee: d.headEmployee,
      employeeCount: d._count.employees,
    }));
  }),

  create: adminProcedure.input(createSchema).mutation(async ({ input }) => {
    if (input.headEmployeeId) {
      const head = await prisma.employee.findUnique({
        where: { id: input.headEmployeeId },
      });
      if (!head) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid head employee" });
      }
      const existing = await prisma.department.findFirst({
        where: { headEmployeeId: input.headEmployeeId },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Employee is already head of another department",
        });
      }
    }
    return prisma.department.create({
      data: {
        name: input.name,
        code: input.code ?? null,
        headEmployeeId: input.headEmployeeId ?? null,
      },
    });
  }),

  update: adminProcedure.input(updateSchema).mutation(async ({ input }) => {
    const { id, ...rest } = input;
    if (rest.headEmployeeId) {
      const head = await prisma.employee.findUnique({
        where: { id: rest.headEmployeeId },
      });
      if (!head) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid head employee" });
      }
      const taken = await prisma.department.findFirst({
        where: {
          headEmployeeId: rest.headEmployeeId,
          NOT: { id },
        },
      });
      if (taken) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Employee is already head of another department",
        });
      }
    }
    return prisma.department.update({
      where: { id },
      data: {
        ...(rest.name !== undefined ? { name: rest.name } : {}),
        ...(rest.code !== undefined ? { code: rest.code } : {}),
        ...(rest.headEmployeeId !== undefined
          ? { headEmployeeId: rest.headEmployeeId }
          : {}),
      },
    });
  }),
});
