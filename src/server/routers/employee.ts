import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { SignatureStatus } from "@prisma/client";
import { createTRPCRouter, protectedProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import {
  getSelfServiceEmployeeProfile,
  myProfileUpdateSchema,
  updateSelfServiceEmployeeProfile,
} from "@/server/routers/employees";

/** Self-service aliases (spec: employee.profile, employee.updateProfile, documents). */
export const employeePortalRouter = createTRPCRouter({
  profile: protectedProcedure.query(async ({ ctx }) => {
    return getSelfServiceEmployeeProfile(ctx.user.id);
  }),

  updateProfile: protectedProcedure
    .input(myProfileUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      return updateSelfServiceEmployeeProfile(ctx.user.id, input);
    }),

  documents: protectedProcedure.query(async ({ ctx }) => {
    const emp = await prisma.employee.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!emp) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No employee profile." });
    }
    return prisma.generatedDocument.findMany({
      where: { employeeId: emp.id },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        category: true,
        fileUrl: true,
        signatureStatus: true,
        signatureProvider: true,
        createdAt: true,
      },
    });
  }),

  uploadDocument: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        category: z.string().min(1),
        fileUrl: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const emp = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!emp) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No employee profile." });
      }
      return prisma.generatedDocument.create({
        data: {
          employeeId: emp.id,
          name: input.name.trim(),
          category: input.category.trim(),
          fileUrl: input.fileUrl.trim(),
          templateId: null,
          signatureStatus: SignatureStatus.NONE,
          generatedBy: ctx.user.id,
        },
      });
    }),
});
