"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Bell, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useEffectivePreviewRole } from "@/hooks/use-effective-preview-role";
import { trpc } from "@/lib/trpc/react";
import { NotificationTypeGlyph } from "@/components/notifications/notification-type-icon";

export function NotificationBell({ className }: { className?: string }) {
  const router = useRouter();
  const effectiveRole = useEffectivePreviewRole("employee");
  const utils = trpc.useUtils();
  const [open, setOpen] = React.useState(false);
  const allNotificationsHref =
    effectiveRole === "employee" ? "/me/notifications" : "/notifications";

  const { data: unreadCount = 0 } = trpc.notifications.unreadCount.useQuery(
    undefined,
    { refetchInterval: 60_000 }
  );

  const { data: listData, isLoading } = trpc.notifications.list.useQuery(
    { filter: "all", limit: 20 },
    { enabled: open }
  );
  const items = listData?.items ?? [];

  const markRead = trpc.notifications.markRead.useMutation({
    onSuccess: () => {
      void utils.notifications.unreadCount.invalidate();
      void utils.notifications.list.invalidate();
    },
  });

  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onSuccess: () => {
      void utils.notifications.unreadCount.invalidate();
      void utils.notifications.list.invalidate();
    },
  });

  React.useEffect(() => {
    const es = new EventSource("/api/notifications/stream");
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          type?: string;
          notifications?: { readAt: string | null }[];
        };
        if (data.type === "initial" && Array.isArray(data.notifications)) {
          utils.notifications.unreadCount.setData(
            undefined,
            data.notifications.length
          );
        }
        if (data.type === "notification") {
          void utils.notifications.unreadCount.invalidate();
          void utils.notifications.list.invalidate();
        }
      } catch {
        /* ignore malformed */
      }
    };
    return () => es.close();
  }, [utils]);

  const showBadge = unreadCount > 0;

  const openNotification = (n: {
    id: string;
    linkUrl: string | null;
    readAt: string | null;
  }) => {
    if (!n.readAt) {
      markRead.mutate({ id: n.id });
    }
    setOpen(false);
    if (n.linkUrl) {
      router.push(n.linkUrl);
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "relative shrink-0 rounded-lg p-2 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2",
            className
          )}
          aria-label={`Notifications${showBadge ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell className="h-[18px] w-[18px] text-gray-700" aria-hidden />
          {showBadge ? (
            <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-[min(100vw-2rem,22rem)] p-0"
        align="end"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <span className="text-sm font-medium text-foreground">
            Notifications
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-primary"
            isDisabled={unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {markAllRead.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              "Mark all read"
            )}
          </Button>
        </div>
        <ScrollArea className="h-[min(60vh,360px)]">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <Bell className="h-10 w-10 text-muted-foreground/40" aria-hidden />
              <p className="text-sm text-muted-foreground">
                You&apos;re all caught up
              </p>
            </div>
          ) : (
            <ul className="py-1">
              {items.map((n) => {
                const unread = !n.readAt;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent/50",
                        unread &&
                          "border-l-[3px] border-l-primary bg-muted/40 dark:bg-muted/25"
                      )}
                      onClick={() => openNotification(n)}
                    >
                      <NotificationTypeGlyph type={n.type} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {n.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {n.message}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground/80">
                          {formatDistanceToNow(new Date(n.createdAt), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
        <div className="border-t border-border px-3 py-2">
          <Link
            href={allNotificationsHref}
            className="block text-center text-xs font-medium text-primary hover:underline"
            onClick={() => setOpen(false)}
          >
            View all notifications
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
