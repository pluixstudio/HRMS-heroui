import { z } from "zod";
import { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import {
  notificationActorInclude,
  toNotificationPayload,
} from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";

const listFilterSchema = z.enum([
  "all",
  "unread",
  "leave",
  "documents",
  "recruitment",
  "performance",
]);

const performanceTypes = [
  NOTIFICATION_TYPES.PROBATION_DUE,
  NOTIFICATION_TYPES.PROBATION_OVERDUE,
  NOTIFICATION_TYPES.ONBOARDING_TASK_OVERDUE,
  NOTIFICATION_TYPES.APPRAISAL_LAUNCHED,
  NOTIFICATION_TYPES.APPRAISAL_SUBMITTED,
  NOTIFICATION_TYPES.CONTRACT_EXPIRING,
] as const;

function whereForFilter(
  filter: z.infer<typeof listFilterSchema>
): Prisma.NotificationWhereInput | undefined {
  switch (filter) {
    case "unread":
      return { readAt: null };
    case "leave":
      return { type: { startsWith: "LEAVE_" } };
    case "documents":
      return { type: { startsWith: "DOC_" } };
    case "recruitment":
      return {
        type: {
          in: [
            NOTIFICATION_TYPES.APPLICATION_RECEIVED,
            NOTIFICATION_TYPES.CANDIDATE_STAGE_CHANGED,
          ],
        },
      };
    case "performance":
      return { type: { in: [...performanceTypes] } };
    default:
      return undefined;
  }
}

export const notificationsRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        filter: listFilterSchema.default("all"),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(50).default(20),
        /** Bell dropdown uses last 20 without pagination offset */
        limit: z.number().int().min(1).max(100).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const extra = whereForFilter(input.filter);
      const where: Prisma.NotificationWhereInput = {
        userId: ctx.user.id,
        ...extra,
      };

      if (input.limit != null) {
        const rows = await prisma.notification.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: input.limit,
          include: notificationActorInclude,
        });
        return {
          items: rows.map(toNotificationPayload),
          total: rows.length,
          page: 1,
          pageSize: input.limit,
        };
      }

      const skip = (input.page - 1) * input.pageSize;

      const [rows, total] = await Promise.all([
        prisma.notification.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: input.pageSize,
          include: notificationActorInclude,
        }),
        prisma.notification.count({ where }),
      ]);

      return {
        items: rows.map(toNotificationPayload),
        total,
        page: input.page,
        pageSize: input.pageSize,
      };
    }),

  unreadCount: protectedProcedure.query(async ({ ctx }) => {
    return prisma.notification.count({
      where: { userId: ctx.user.id, readAt: null },
    });
  }),

  markRead: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.notification.findFirst({
        where: { id: input.id, userId: ctx.user.id },
        include: notificationActorInclude,
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (row.readAt) return toNotificationPayload(row);
      const updated = await prisma.notification.update({
        where: { id: input.id },
        data: { readAt: new Date() },
        include: notificationActorInclude,
      });
      return toNotificationPayload(updated);
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await prisma.notification.updateMany({
      where: { userId: ctx.user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true as const };
  }),
});
