import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notificationBus } from "@/lib/notification-bus";

export type NotificationPayload = {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
  actorName: string | null;
  actorAvatar: string | null;
  linkUrl: string | null;
};

const notificationActorInclude = {
  actorUser: {
    select: {
      email: true,
      employee: {
        select: { firstName: true, lastName: true, avatarUrl: true },
      },
    },
  },
} as const;

export type NotificationRowWithActor = Prisma.NotificationGetPayload<{
  include: typeof notificationActorInclude;
}>;

function actorLabel(
  actor:
    | {
        email: string;
        employee: {
          firstName: string;
          lastName: string;
        } | null;
      }
    | null
    | undefined
): string | null {
  if (!actor) return null;
  if (actor.employee) {
    return `${actor.employee.firstName} ${actor.employee.lastName}`.trim();
  }
  return actor.email;
}

export function toNotificationPayload(row: NotificationRowWithActor): NotificationPayload {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.body,
    entityType: row.entityType ?? null,
    entityId: row.entityId ?? null,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    actorName: actorLabel(row.actorUser),
    actorAvatar: row.actorUser?.employee?.avatarUrl ?? null,
    linkUrl: row.linkUrl ?? null,
  };
}

export type CreateNotificationInput = {
  userId: string;
  type: string;
  title: string;
  message: string;
  linkUrl?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  actorId?: string | null;
  metadata?: Record<string, unknown> | null;
};

/** Inserts a notification row and pushes it to the user SSE channel. Never throws. */
export async function createNotification(
  input: CreateNotificationInput
): Promise<NotificationRowWithActor | null> {
  try {
    const row = await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.message,
        linkUrl: input.linkUrl ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        actorUserId: input.actorId ?? null,
        metadata:
          input.metadata === undefined || input.metadata === null
            ? undefined
            : (input.metadata as Prisma.InputJsonValue),
      },
      include: notificationActorInclude,
    });

    try {
      notificationBus.publish(input.userId, {
        type: "notification",
        notification: toNotificationPayload(row),
      });
    } catch (e) {
      console.warn("Notification SSE publish skipped:", e);
    }

    return row;
  } catch (e) {
    console.warn("Notification skipped:", e);
    return null;
  }
}

/** @deprecated Use createNotification({ message }) instead. */
export async function createInAppNotification(input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  linkUrl?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  return createNotification({
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.body,
    linkUrl: input.linkUrl,
    metadata: input.metadata,
  });
}

export async function loadNotificationPayloadsForUser(
  userId: string,
  opts?: { unreadOnly?: boolean; take?: number }
): Promise<NotificationPayload[]> {
  const rows = await prisma.notification.findMany({
    where: {
      userId,
      ...(opts?.unreadOnly ? { readAt: null } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: opts?.take ?? 100,
    include: notificationActorInclude,
  });
  return rows.map(toNotificationPayload);
}

export { notificationActorInclude };
