import * as React from "react";

/**
 * Max-width column inside `AdminManagerShell` `<main>`.
 * Horizontal, top, and bottom padding are applied on `<main>` in the shell.
 * Optional `title` / `description` render a page heading block above children.
 */
export function PageWrapper({
  children,
  title,
  description,
}: {
  children: React.ReactNode;
  title?: string;
  description?: string;
}) {
  return (
    <div className="mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col">
      {title ? (
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          {description ? (
            <p className="mt-0.5 text-sm font-normal text-muted-foreground">{description}</p>
          ) : null}
        </header>
      ) : null}
      {children}
    </div>
  );
}
