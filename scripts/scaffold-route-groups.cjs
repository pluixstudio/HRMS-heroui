const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

const page = (title) => `export default function Page() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold tracking-tight">${title.replace(/</g, "")}</h1>
    </div>
  );
}
`;

const loading = `import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-48 max-w-full sm:w-64" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
`;

const error = `"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-semibold tracking-tight text-destructive">
        Something went wrong
      </h1>
      <p className="text-sm text-muted-foreground">{error.message}</p>
      <Button type="button" variant="outline" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}
`;

function write(file, content) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, content);
}

const routes = {
  admin: [
    [["dashboard"], "Dashboard"],
    [["search"], "Search"],
    [["people", "employees"], "All employees"],
    [["people", "employees", "new"], "Add employee"],
    [["people", "employees", "[id]"], "Employee profile"],
    [["people", "employees", "[id]", "edit"], "Edit employee"],
    [["people", "departments"], "Departments"],
    [["people", "org-chart"], "Org chart"],
    [["people", "onboarding"], "Active onboarding"],
    [["recruitment", "jobs"], "Job listings"],
    [["recruitment", "jobs", "new"], "Create job"],
    [["recruitment", "jobs", "[id]", "edit"], "Edit job"],
    [["recruitment", "pipeline"], "Candidate pipeline"],
    [["recruitment", "applications"], "Applications"],
    [["recruitment", "candidates", "[id]"], "Candidate"],
    [["documents", "templates"], "Template library"],
    [["documents", "generate"], "Generate document"],
    [["documents", "log"], "Document log"],
    [["time", "leave-requests"], "Leave requests"],
    [["time", "attendance"], "Attendance"],
    [["time", "calendar"], "Team calendar"],
    [["performance", "appraisals"], "Appraisals"],
    [["performance", "probation"], "Probation"],
    [["settings", "company"], "Company settings"],
    [["settings", "roles"], "Roles"],
    [["settings", "leave-types"], "Leave types"],
    [["settings", "onboarding-workflows"], "Onboarding workflows"],
    [["settings", "integrations"], "Integrations"],
  ],
  manager: [
    [["manager", "dashboard"], "Manager dashboard"],
    [["manager", "team"], "Team"],
    [["manager", "leave-approvals"], "Leave approvals"],
  ],
  employee: [
    [["me", "dashboard"], "My dashboard"],
    [["me", "profile"], "My profile"],
    [["me", "calendar"], "My calendar"],
    [["me", "documents"], "My documents"],
    [["me", "leave", "request"], "Request leave"],
    [["me", "performance"], "My performance"],
  ],
  candidate: [
    [["careers", "apply", "[jobId]"], "Apply for role"],
    [["careers", "my-application", "[token]"], "Application status"],
  ],
};

function collectPrefixDirs(groupName, segments) {
  const dirs = new Set();
  const base = path.join(root, "src", "app", `(${groupName})`);
  dirs.add(base);
  const acc = [];
  for (const seg of segments) {
    acc.push(seg);
    dirs.add(path.join(base, ...acc));
  }
  return dirs;
}

function scaffoldGroup(groupName, portalLayout) {
  const list = routes[groupName];
  const allDirs = new Set();
  for (const [segs] of list) {
    for (const d of collectPrefixDirs(groupName, segs)) {
      allDirs.add(d);
    }
  }

  for (const dir of allDirs) {
    write(path.join(dir, "loading.tsx"), loading);
    write(path.join(dir, "error.tsx"), error);
  }

  if (portalLayout) {
    write(
      path.join(root, "src", "app", `(${groupName})`, "layout.tsx"),
      `import { PortalAppLayout } from "@/components/app/portal-app-layout";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalAppLayout>{children}</PortalAppLayout>;
}
`
    );
  } else {
    write(
      path.join(root, "src", "app", `(${groupName})`, "layout.tsx"),
      `export default function CandidateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-lg">{children}</div>
    </div>
  );
}
`
    );
  }

  for (const [segs, title] of list) {
    const dir = path.join(root, "src", "app", `(${groupName})`, ...segs);
    write(path.join(dir, "page.tsx"), page(title));
    write(path.join(dir, "loading.tsx"), loading);
    write(path.join(dir, "error.tsx"), error);
  }
}

scaffoldGroup("admin", true);
scaffoldGroup("manager", true);
scaffoldGroup("employee", true);
scaffoldGroup("candidate", false);

console.log("Route groups scaffolded.");
