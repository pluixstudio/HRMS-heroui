import { z } from "zod";
import { endOfDay } from "date-fns";
import { TRPCError } from "@trpc/server";
import {
  DocumentFileFormat,
  DocumentTemplateCategory,
  Prisma,
  SignatureProvider,
  SignatureStatus,
} from "@prisma/client";
import { createTRPCRouter, adminProcedure, protectedProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";
import { applyPlaceholders, extractPlaceholderKeys } from "@/lib/document-placeholders";
import {
  buildEmployeePlaceholderBase,
  resolvePlaceholderKeys,
} from "@/lib/resolve-placeholders";

function parsePlaceholderArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}

/** PostgreSQL UTF-8 text rejects U+0000; strip NULs and other C0 controls (keep TAB/LF/CR). */
function sanitizePostgresTextField(
  value: string | null | undefined,
  opts?: { maxLen?: number }
): string | null {
  if (value == null) return null;
  let s = value.replace(/\0/g, "");
  s = s.replace(/[\x01-\x08\x0B\x0C\x0E-\x1F]/g, "");
  const max = opts?.maxLen ?? 2_000_000;
  if (s.length > max) s = s.slice(0, max);
  const t = s.trim();
  return t.length ? t : null;
}

/**
 * Store template file as a clean data URL: round-trip payload through base64 so the DB
 * only holds ASCII (no embedded NULs from mistaken binary-as-UTF8).
 */
function normalizeTemplateFileUrlForDb(fileUrl: string): string {
  const trimmed = fileUrl.replace(/\0/g, "");
  const comma = trimmed.indexOf(",");
  if (!trimmed.startsWith("data:") || comma === -1) {
    return trimmed;
  }
  const header = trimmed.slice(0, comma);
  const dataPart = trimmed.slice(comma + 1).replace(/\s/g, "");
  try {
    const buf = Buffer.from(dataPart, "base64");
    return `${header},${buf.toString("base64")}`;
  } catch {
    return trimmed;
  }
}

async function loadEmployeeForPlaceholders(employeeId: string) {
  return prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      department: { select: { name: true } },
      manager: {
        select: { firstName: true, lastName: true },
      },
    },
  });
}

async function resolvePlaceholderValuesForUser(
  employeeId: string,
  keys: string[],
  includeSalary: boolean
): Promise<Record<string, string>> {
  const e = await loadEmployeeForPlaceholders(employeeId);
  if (!e) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found" });
  }
  const base = buildEmployeePlaceholderBase(e, { includeSalary });
  return resolvePlaceholderKeys(keys, base);
}

function buildHtmlDocument(
  title: string,
  body: string,
  resolved: Record<string, string>
): string {
  const safeBody = body.trim()
    ? applyPlaceholders(body, resolved)
    : `<p>${Object.entries(resolved)
        .map(([k, v]) => `<strong>${k}</strong>: ${escapeHtml(v)}`)
        .join("<br/>")}</p>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title>
  <style>body{font-family:system-ui,sans-serif;line-height:1.5;padding:24px;max-width:720px;margin:0 auto;color:#111827}</style>
  </head><body><h1>${escapeHtml(title)}</h1>${safeBody}</body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toDataUrlHtml(html: string): string {
  const b64 = Buffer.from(html, "utf-8").toString("base64");
  return `data:text/html;base64,${b64}`;
}

function letterheadWrapper(innerBody: string): string {
  const company = process.env.COMPANY_DISPLAY_NAME?.trim() || "Fíric";
  return `<div class="letterhead" style="border-bottom:2px solid #2E7D32;padding-bottom:16px;margin-bottom:24px">
    <div style="font-size:20px;font-weight:600;color:#2E7D32">${escapeHtml(company)}</div>
    <div style="font-size:12px;color:#6B7280;margin-top:4px">Official document</div>
  </div>${innerBody}`;
}

function buildPreviewHtml(
  title: string,
  body: string,
  resolved: Record<string, string>
): string {
  const merged = body.trim()
    ? applyPlaceholders(body, resolved)
    : `<p style="color:#6B7280">No template body — stored values only.</p>`;
  const wrapped = letterheadWrapper(`<h1 style="font-size:1.25rem;margin:0 0 16px">${escapeHtml(title)}</h1><div class="doc-body">${merged}</div>`);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title>
  <style>
    body{font-family:'DM Sans',system-ui,sans-serif;line-height:1.6;padding:32px;max-width:720px;margin:0 auto;color:#111827;background:#fff}
    .doc-body p{margin:0 0 12px}
    .doc-body ul,.doc-body ol{margin:8px 0;padding-left:1.25rem}
  </style></head><body>${wrapped}</body></html>`;
}

function parseResolvedRecord(raw: unknown): Record<string, string> {
  if (raw == null || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

const templateListInput = z.object({
  search: z.string().optional(),
  category: z.nativeEnum(DocumentTemplateCategory).optional(),
});

const generatedListInput = z.object({
  search: z.string().optional(),
  signatureStatus: z.nativeEnum(SignatureStatus).optional(),
  employeeId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export const documentsRouter = createTRPCRouter({
  listTemplates: adminProcedure
    .input(templateListInput.optional())
    .query(async ({ input }) => {
      const i = input ?? {};
      const where: Prisma.DocumentTemplateWhereInput = {
        ...(i.search?.trim()
          ? {
              name: {
                contains: i.search.trim(),
                mode: "insensitive" as const,
              },
            }
          : {}),
        ...(i.category ? { category: i.category } : {}),
      };

      const rows = await prisma.documentTemplate.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        include: {
          author: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
          _count: { select: { generatedDocuments: true } },
        },
      });
      return rows.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        format: t.format,
        fileUrl: t.fileUrl,
        placeholders: parsePlaceholderArray(t.placeholders),
        sourceText: t.sourceText,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        createdBy: t.createdBy,
        authorLabel: t.author.employee
          ? `${t.author.employee.firstName} ${t.author.employee.lastName}`
          : t.author.email,
        generatedCount: t._count.generatedDocuments,
      }));
    }),

  getTemplate: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const t = await prisma.documentTemplate.findUnique({
        where: { id: input.id },
      });
      if (!t) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      }
      return {
        ...t,
        placeholders: parsePlaceholderArray(t.placeholders),
      };
    }),

  createTemplate: adminProcedure
    .input(
      z.object({
        name: z.string().min(1),
        category: z.nativeEnum(DocumentTemplateCategory),
        format: z.nativeEnum(DocumentFileFormat),
        fileUrl: z.string().min(1),
        placeholders: z.array(z.string()),
        sourceText: z.string().optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const fileUrl = normalizeTemplateFileUrlForDb(input.fileUrl);
      const sourceText = sanitizePostgresTextField(input.sourceText ?? undefined);
      return prisma.documentTemplate.create({
        data: {
          name: input.name,
          category: input.category,
          format: input.format,
          fileUrl,
          placeholders: input.placeholders as unknown as Prisma.InputJsonValue,
          sourceText,
          createdBy: ctx.user.id,
        },
      });
    }),

  updateTemplate: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).optional(),
        category: z.nativeEnum(DocumentTemplateCategory).optional(),
        format: z.nativeEnum(DocumentFileFormat).optional(),
        fileUrl: z.string().min(1).optional(),
        placeholders: z.array(z.string()).optional(),
        sourceText: z.string().optional().nullable(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...rest } = input;
      const existing = await prisma.documentTemplate.findUnique({ where: { id } });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      }
      return prisma.documentTemplate.update({
        where: { id },
        data: {
          ...(rest.name != null ? { name: rest.name } : {}),
          ...(rest.category != null ? { category: rest.category } : {}),
          ...(rest.format != null ? { format: rest.format } : {}),
          ...(rest.fileUrl != null
            ? { fileUrl: normalizeTemplateFileUrlForDb(rest.fileUrl) }
            : {}),
          ...(rest.placeholders != null
            ? {
                placeholders:
                  rest.placeholders as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(rest.sourceText !== undefined
            ? { sourceText: sanitizePostgresTextField(rest.sourceText ?? undefined) }
            : {}),
        },
      });
    }),

  deleteTemplate: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.documentTemplate.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),

  duplicateTemplate: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const t = await prisma.documentTemplate.findUnique({
        where: { id: input.id },
      });
      if (!t) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      }
      const placeholders = parsePlaceholderArray(t.placeholders);
      return prisma.documentTemplate.create({
        data: {
          name: `${t.name} (Copy)`,
          category: t.category,
          format: t.format,
          fileUrl: normalizeTemplateFileUrlForDb(t.fileUrl),
          placeholders: placeholders as unknown as Prisma.InputJsonValue,
          sourceText: sanitizePostgresTextField(t.sourceText ?? undefined),
          createdBy: ctx.user.id,
        },
      });
    }),

  parsePlaceholdersFromText: adminProcedure
    .input(z.object({ text: z.string() }))
    .query(({ input }) => extractPlaceholderKeys(input.text)),

  resolveForEmployee: adminProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        placeholderKeys: z.array(z.string()),
      })
    )
    .query(async ({ ctx, input }) => {
      const includeSalary = ctx.user.role === "admin";
      return resolvePlaceholderValuesForUser(
        input.employeeId,
        input.placeholderKeys,
        includeSalary
      );
    }),

  createGeneratedDocument: adminProcedure
    .input(
      z.object({
        templateId: z.string().uuid(),
        employeeId: z.string().uuid(),
        name: z.string().min(1),
        resolvedPlaceholders: z.record(z.string(), z.string()),
        signatureMode: z.enum(["NONE", "DOCUSIGN", "DROPBOX_SIGN"]),
        recipientEmail: z.string().email(),
        customMessage: z.string().optional(),
        ccAdmin: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const template = await prisma.documentTemplate.findUnique({
        where: { id: input.templateId },
      });
      if (!template) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      }

      const html = buildPreviewHtml(
        input.name,
        template.sourceText ?? "",
        input.resolvedPlaceholders
      );
      const fileUrl = toDataUrlHtml(html);

      const signatureStatus: SignatureStatus =
        input.signatureMode === "NONE" ? SignatureStatus.NONE : SignatureStatus.PENDING;
      const signatureProvider: SignatureProvider | null =
        input.signatureMode === "DOCUSIGN"
          ? SignatureProvider.DOCUSIGN
          : input.signatureMode === "DROPBOX_SIGN"
            ? SignatureProvider.DROPBOX_SIGN
            : null;

      const doc = await prisma.generatedDocument.create({
        data: {
          employeeId: input.employeeId,
          templateId: template.id,
          name: input.name,
          category: template.category,
          fileUrl,
          signatureStatus,
          signatureProvider,
          generatedBy: ctx.user.id,
          resolvedPlaceholders:
            input.resolvedPlaceholders as unknown as Prisma.InputJsonValue,
          recipientEmail: input.recipientEmail,
          customMessage: input.customMessage ?? null,
          ccAdmin: input.ccAdmin,
        },
      });

      if (signatureStatus === SignatureStatus.PENDING) {
        const empRow = await prisma.employee.findUnique({
          where: { id: input.employeeId },
          select: { userId: true },
        });
        if (empRow?.userId) {
          await createNotification({
            userId: empRow.userId,
            type: NOTIFICATION_TYPES.DOC_SENT,
            title: "Document sent for signature",
            message: `"${input.name}" is ready for you to review and sign.`,
            linkUrl: "/me/documents",
            entityType: "GeneratedDocument",
            entityId: doc.id,
            actorId: ctx.user.id,
          });
        }
      }

      return doc;
    }),

  getGeneratedDocument: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const row = await prisma.generatedDocument.findUnique({
        where: { id: input.id },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              avatarUrl: true,
            },
          },
          template: { select: { id: true, name: true } },
          author: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      }
      return {
        id: row.id,
        name: row.name,
        category: row.category,
        fileUrl: row.fileUrl,
        signatureStatus: row.signatureStatus,
        signatureProvider: row.signatureProvider,
        createdAt: row.createdAt,
        lastSentAt: row.lastSentAt,
        resolvedPlaceholders: parseResolvedRecord(row.resolvedPlaceholders),
        recipientEmail: row.recipientEmail,
        customMessage: row.customMessage,
        ccAdmin: row.ccAdmin,
        employee: row.employee,
        template: row.template,
        authorLabel: row.author.employee
          ? `${row.author.employee.firstName} ${row.author.employee.lastName}`
          : row.author.email,
      };
    }),

  listGeneratedDocuments: adminProcedure
    .input(generatedListInput.optional())
    .query(async ({ input }) => {
      const i = input ?? { page: 1, pageSize: 20 };
      const where: Prisma.GeneratedDocumentWhereInput = {
        ...(i.signatureStatus
          ? { signatureStatus: i.signatureStatus }
          : {}),
        ...(i.employeeId ? { employeeId: i.employeeId } : {}),
        ...(i.dateFrom || i.dateTo
          ? {
              createdAt: {
                ...(i.dateFrom ? { gte: i.dateFrom } : {}),
                ...(i.dateTo ? { lte: endOfDay(i.dateTo) } : {}),
              },
            }
          : {}),
        ...(i.search?.trim()
          ? {
              OR: [
                {
                  name: {
                    contains: i.search.trim(),
                    mode: "insensitive" as const,
                  },
                },
                {
                  employee: {
                    OR: [
                      {
                        firstName: {
                          contains: i.search.trim(),
                          mode: "insensitive" as const,
                        },
                      },
                      {
                        lastName: {
                          contains: i.search.trim(),
                          mode: "insensitive" as const,
                        },
                      },
                      {
                        email: {
                          contains: i.search.trim(),
                          mode: "insensitive" as const,
                        },
                      },
                    ],
                  },
                },
              ],
            }
          : {}),
      };

      const skip = (i.page - 1) * i.pageSize;

      const [total, rows] = await prisma.$transaction([
        prisma.generatedDocument.count({ where }),
        prisma.generatedDocument.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: i.pageSize,
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatarUrl: true,
              },
            },
            template: { select: { id: true, name: true } },
            author: {
              select: {
                email: true,
                employee: { select: { firstName: true, lastName: true } },
              },
            },
          },
        }),
      ]);

      return {
        total,
        items: rows.map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category,
          fileUrl: r.fileUrl,
          signatureStatus: r.signatureStatus,
          signatureProvider: r.signatureProvider,
          createdAt: r.createdAt,
          lastSentAt: r.lastSentAt,
          resolvedPlaceholders: parseResolvedRecord(r.resolvedPlaceholders),
          employee: r.employee,
          template: r.template,
          authorLabel: r.author.employee
            ? `${r.author.employee.firstName} ${r.author.employee.lastName}`
            : r.author.email,
        })),
      };
    }),

  voidDocument: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.generatedDocument.update({
        where: { id: input.id },
        data: { signatureStatus: SignatureStatus.VOIDED },
      });
      return { ok: true as const };
    }),

  resendDocument: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const doc = await prisma.generatedDocument.findUnique({
        where: { id: input.id },
      });
      if (!doc) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      }
      await prisma.generatedDocument.update({
        where: { id: input.id },
        data: { lastSentAt: new Date() },
      });
      return { ok: true as const, queued: true as const };
    }),

  listMyDocuments: protectedProcedure.query(async ({ ctx }) => {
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

  uploadMyPersonalDocument: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        category: z.string().min(1).default("Personal"),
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

  /** Employee confirms they have reviewed/signed (native flow). */
  acknowledgeMyDocumentSignature: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const emp = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!emp) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No employee profile." });
      }
      const doc = await prisma.generatedDocument.findFirst({
        where: {
          id: input.id,
          employeeId: emp.id,
          signatureStatus: SignatureStatus.PENDING,
        },
      });
      if (!doc) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Document not found or not awaiting signature.",
        });
      }
      return prisma.generatedDocument.update({
        where: { id: doc.id },
        data: {
          signatureStatus: SignatureStatus.SIGNED,
          signedAt: new Date(),
          signatureProvider: SignatureProvider.NATIVE,
        },
      });
    }),
});
