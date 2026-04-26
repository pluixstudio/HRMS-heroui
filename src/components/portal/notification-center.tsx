"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, CheckCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  initialNotifications,
  type NotificationItem,
} from "@/lib/mock-notifications";
import { useRouter } from "next/navigation";

function typeDot(type: NotificationItem["type"]) {
  const map = {
    leave: "bg-sky-500",
    hiring: "bg-violet-500",
    doc: "bg-emerald-500",
    system: "bg-amber-500",
  } as const;
  return map[type];
}

export function NotificationCenter() {
  const router = useRouter();
  const [items, setItems] = React.useState<NotificationItem[]>(
    () => initialNotifications
  );
  const [open, setOpen] = React.useState(false);

  const unread = items.filter((n) => !n.read).length;

  function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  function markRead(id: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }

  function onItemClick(n: NotificationItem) {
    markRead(n.id);
    if (n.type === "leave") router.push("/time/leave-requests");
    else if (n.type === "hiring") router.push("/recruitment/pipeline");
    else if (n.type === "doc") router.push("/documents/log");
    else router.push("/dashboard");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          isIconOnly
          className="relative h-9 w-9 shrink-0 rounded-lg"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        >
          <Bell className="h-[18px] w-[18px]" />
          <AnimatePresence>
            {unread > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-0.5 text-[10px] font-bold text-white"
              >
                {unread > 9 ? "9+" : unread}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(100vw-2rem,380px)] p-0 shadow-xl"
        align="end"
        sideOffset={8}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">
              Stay on top of HR workflows
            </p>
          </div>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={markAllRead}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-[min(60vh,320px)]">
          <ul className="p-2">
            <AnimatePresence initial={false}>
              {items.map((n, i) => (
                <motion.li
                  key={n.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <button
                    type="button"
                    onClick={() => onItemClick(n)}
                    className={cn(
                      "flex w-full gap-3 rounded-lg px-3 py-3 text-left text-sm transition-colors hover:bg-muted/80",
                      !n.read && "bg-primary/[0.04]"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        typeDot(n.type)
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-medium leading-tight">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {n.time}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {n.body}
                      </span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </ScrollArea>
        <Separator />
        <div className="p-2">
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: "ghost", size: "md" }),
              "font-semibold flex h-9 w-full items-center justify-center text-xs"
            )}
          >
            View all activity
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
