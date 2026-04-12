import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { Session } from "next-auth";
import {
  createTRPCRouter,
  protectedProcedure,
  adminProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { getEmployeeDocumentAccessDeniedReason } from "@/lib/employee-document-access";

async function assertCanAccessEmployeeDocument(
  user: NonNullable<Session["user"]>,
  employeeId: string
) {
  const reason = await getEmployeeDocumentAccessDeniedReason(user, employeeId);
  if (reason) {
    throw new TRPCError({ code: "FORBIDDEN", message: reason });
  }
}

const EMPLOYEE_DOCUMENT_CATEGORIES = [
  "contract",
  "id",
  "certification",
  "policy",
  "payroll",
  "sick_cert",
  "cv",
  "other",
] as const;

export const employeeDocumentCategorySchema = z.enum(EMPLOYEE_DOCUMENT_CATEGORIES);

const MAX_DECODED_BYTES = 12 * 1024 * 1024;

function decodeDataUrlForUpload(dataUrl: string): { mime: string; buffer: Buffer } {
  const m = /^data:([^;,]+)(;[^,]*)?;base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid base64 data URL",
    });
  }
  const mime = m[1].trim() || "application/octet-stream";
  let buffer: Buffer;
  try {
    buffer = Buffer.from(m[3], "base64");
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid base64 payload",
    });
  }
  if (buffer.length > MAX_DECODED_BYTES) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `File must be ${MAX_DECODED_BYTES / (1024 * 1024)}MB or smaller`,
    });
  }
  return { mime, buffer };
}

export const employeeDocumentsRouter = createTRPCRouter({
  list: protectedProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }
      await assertCanAccessEmployeeDocument(ctx.user, input.employeeId);

      return prisma.employeeDocument.findMany({
        where: { employeeId: input.employeeId, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          category: true,
          fileSize: true,
          mimeType: true,
          createdAt: true,
        },
      });
    }),

  upload: protectedProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        name: z.string().min(1).max(512),
        category: employeeDocumentCategorySchema,
        fileUrl: z.string().min(1).max(30_000_000),
        fileSize: z.number().int().positive().optional(),
        mimeType: z.string().max(200).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }
      await assertCanAccessEmployeeDocument(ctx.user, input.employeeId);

      decodeDataUrlForUpload(input.fileUrl);

      return prisma.employeeDocument.create({
        data: {
          employeeId: input.employeeId,
          name: input.name.trim(),
          category: input.category,
          fileUrl: input.fileUrl,
          fileSize: input.fileSize ?? null,
          mimeType: input.mimeType?.trim() || null,
          uploadedById: ctx.user.id,
        },
        select: {
          id: true,
          name: true,
          category: true,
          fileSize: true,
          mimeType: true,
          createdAt: true,
        },
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const doc = await prisma.employeeDocument.findFirst({
        where: { id: input.id, deletedAt: null },
        select: { id: true, employeeId: true },
      });
      if (!doc) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await prisma.employeeDocument.update({
        where: { id: doc.id },
        data: { deletedAt: new Date() },
      });
      return { ok: true as const, employeeId: doc.employeeId };
    }),
});
