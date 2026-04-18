import * as React from "react";

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4 text-foreground">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-foreground [color:var(--color-foreground)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm font-normal text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="ml-4 flex shrink-0 flex-wrap items-center justify-end gap-3">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
