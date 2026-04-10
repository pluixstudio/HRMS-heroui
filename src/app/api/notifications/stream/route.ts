import { auth } from "@/lib/auth";
import { loadNotificationPayloadsForUser } from "@/lib/create-notification";
import { notificationBus } from "@/lib/notification-bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HEARTBEAT_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const userId = session.user.id;
  const encoder = new TextEncoder();

  const cleanups: Array<() => void> = [];

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(obj)}\n\n`)
          );
        } catch {
          /* stream closed */
        }
      };

      send({ type: "connected", userId });

      try {
        const initial = await loadNotificationPayloadsForUser(userId, {
          unreadOnly: true,
          take: 100,
        });
        send({ type: "initial", notifications: initial });
      } catch {
        send({ type: "initial", notifications: [] as unknown[] });
      }

      cleanups.push(notificationBus.subscribe(userId, send));

      const hb = setInterval(() => {
        send({ type: "ping", t: Date.now() });
      }, HEARTBEAT_MS);
      cleanups.push(() => clearInterval(hb));
    },
    cancel() {
      for (const fn of cleanups) fn();
      cleanups.length = 0;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
