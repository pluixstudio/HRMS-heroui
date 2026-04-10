"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc/react";
import { NotificationTypeGlyph } from "@/components/notifications/notification-type-icon";
import { PageHeader } from "@/components/layout/PageHeader";

const FILTERS = [
  "all",
  "unread",
  "leave",
  "documents",
  "recruitment",
  "performance",
] as const;

type Filter = (typeof FILTERS)[number];

const FILTER_LABEL: Record<Filter, string> = {
  all: "All",
  unread: "Unread",
  leave: "Leave",
  documents: "Documents",
  recruitment: "Recruitment",
  performance: "Performance",
};

const EMPTY: Record<Filter, string> = {
  all: "No notifications yet.",
  unread: "No unread notifications.",
  leave: "No leave notifications for this filter.",
  documents: "No document notifications.",
  recruitment: "No recruitment notifications.",
  performance: "No performance notifications.",
};

export function NotificationsPageClient() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [page, setPage] = React.useState(1);
  const pageSize = 20;

  React.useEffect(() => {
    setPage(1);
  }, [filter]);

  const { data, isLoading } = trpc.notifications.list.useQuery({
    filter,
    page,
    pageSize,
  });

  const { data: unreadCount = 0 } = trpc.notifications.unreadCount.useQuery();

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

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openNotification = (n: {
    id: string;
    linkUrl: string | null;
    readAt: string | null;
  }) => {
    if (!n.readAt) {
      markRead.mutate({ id: n.id });
    }
    if (n.linkUrl) {
      router.push(n.linkUrl);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Notifications"
        description="Stay on top of leave, documents, hiring, and reviews."
      />

      <div className="mb-6 flex items-center gap-3">
        <div className="min-w-0 flex-1" />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="whitespace-nowrap"
            disabled={unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {markAllRead.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            ) : null}
            Mark all read
          </Button>
        </div>
      </div>

      <Tabs
        value={filter}
        onValueChange={(v) => setFilter(v as Filter)}
        className="w-full"
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
          {FILTERS.map((f) => (
            <TabsTrigger
              key={f}
              value={f}
              className="text-xs sm:text-sm"
            >
              {FILTER_LABEL[f]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
          {EMPTY[filter]}
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((n) => {
              const unread = !n.readAt;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className={cn(
                      "flex w-full gap-4 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:bg-accent/30",
                      unread &&
                        "border-l-[4px] border-l-[#2563EB] bg-[#F8FAFC]"
                    )}
                  >
                    <NotificationTypeGlyph type={n.type} className="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{n.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {n.message}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground/80">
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

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
