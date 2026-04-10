"use client";

import { cn } from "@/lib/utils";

export function HeadcountChartPlaceholder({ className }: { className?: string }) {
  const heights = [55, 58, 60, 59, 62, 64, 63, 65, 67, 68, 70, 72];
  return (
    <div
      className={cn(
        "flex h-52 items-end gap-1 rounded-xl border border-border bg-card p-4",
        className
      )}
    >
      {heights.map((h, i) => (
        <div
          key={i}
          className="group relative flex flex-1 flex-col items-center justify-end"
        >
          <div
            className="w-full max-w-6 rounded-t-md bg-primary/75 transition-all hover:bg-primary"
            style={{ height: `${h}%` }}
          />
        </div>
      ))}
    </div>
  );
}

export function LeaveMixPlaceholder({ className }: { className?: string }) {
  const parts = [
    { label: "Annual", pct: 62, color: "bg-sky-500" },
    { label: "Sick", pct: 22, color: "bg-amber-500" },
    { label: "Unpaid", pct: 10, color: "bg-violet-500" },
    { label: "Parental", pct: 6, color: "bg-emerald-500" },
  ];
  return (
    <div
      className={cn(
        "flex h-52 flex-col justify-center gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center",
        className
      )}
    >
      <div
        className="mx-auto h-32 w-32 shrink-0 rounded-full border-4 border-border"
        style={{
          background: `conic-gradient(var(--color-primary) 0 62%, oklch(0.75 0.12 230) 0 84%, oklch(0.75 0.14 300) 0 94%, oklch(0.7 0.12 160) 0)`,
        }}
      />
      <ul className="min-w-0 flex-1 space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-full", p.color)} />
              {p.label}
            </span>
            <span className="font-medium tabular-nums">{p.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
