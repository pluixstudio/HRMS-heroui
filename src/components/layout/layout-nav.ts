import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  GitFork,
  Building2,
  Briefcase,
  Kanban,
  UserSearch,
  FileText,
  FilePlus,
  FileCheck,
  CalendarOff,
  Calendar,
  Clock,
  Timer,
  Star,
  Settings,
  SlidersHorizontal,
  Shield,
  ClipboardList,
  Contact,
  UserPlus,
  BarChart3,
  Bell,
  Plug,
  Plane,
  FolderOpen,
  UserCircle,
  LineChart,
} from "lucide-react";
import type { AppRole } from "@/types/next-auth";

export type LayoutNavItem = {
  href: string;
  /** When set, managers use this href instead (e.g. dashboard). */
  hrefManager?: string;
  label: string;
  icon: LucideIcon;
  /** If set, only these roles see the item (admin-only omits manager). */
  roles?: AppRole[];
};

export type LayoutNavGroup = {
  label: string;
  items: LayoutNavItem[];
};

/** Employee portal (`/me/*`) — used when session role is `employee`. */
export const employeeNavGroups: LayoutNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/me/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "My Work",
    items: [
      { href: "/me/leave", label: "Leave", icon: Plane },
      { href: "/me/calendar", label: "Calendar", icon: Calendar },
      { href: "/me/documents", label: "Documents", icon: FolderOpen },
      { href: "/me/performance", label: "Performance", icon: LineChart },
      { href: "/me/onboarding", label: "Onboarding", icon: ClipboardList },
    ],
  },
  {
    label: "My Info",
    items: [{ href: "/me/profile", label: "Profile", icon: UserCircle }],
  },
];

/** Manager portal — used when session role is `manager`. */
export const managerNavGroups: LayoutNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/manager/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "My Team",
    items: [
      { href: "/manager/team", label: "Team", icon: Contact },
      {
        href: "/manager/approvals",
        label: "Leave Approvals",
        icon: ClipboardList,
      },
    ],
  },
  {
    label: "My Work",
    items: [
      { href: "/me/leave", label: "Leave", icon: Plane },
      { href: "/me/calendar", label: "Calendar", icon: Calendar },
      { href: "/me/documents", label: "Documents", icon: FolderOpen },
      { href: "/me/performance", label: "Performance", icon: LineChart },
    ],
  },
  {
    label: "My Info",
    items: [{ href: "/me/profile", label: "Profile", icon: UserCircle }],
  },
];

const ALL: AppRole[] = ["admin", "manager", "employee"];

export const layoutNavGroups: LayoutNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/dashboard",
        hrefManager: "/manager/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "manager"],
      },
      {
        href: "/analytics",
        label: "Analytics",
        icon: BarChart3,
        roles: ["admin"],
      },
      {
        href: "/notifications",
        label: "Notifications",
        icon: Bell,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    label: "Manager portal",
    items: [
      {
        href: "/manager/team",
        label: "My team",
        icon: Contact,
        roles: ["admin", "manager"],
      },
      {
        href: "/manager/approvals",
        label: "Leave approvals",
        icon: ClipboardList,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        href: "/people/employees",
        label: "Employees",
        icon: Users,
        roles: ["admin", "manager"],
      },
      {
        href: "/people/contracts",
        label: "Contracts",
        icon: FileCheck,
        roles: ["admin", "manager"],
      },
      {
        href: "/people/org-chart",
        label: "Org Chart",
        icon: GitFork,
        roles: ["admin", "manager"],
      },
      {
        href: "/people/onboarding",
        label: "Onboarding",
        icon: UserPlus,
        roles: ["admin"],
      },
    ],
  },
  {
    label: "Recruitment",
    items: [
      {
        href: "/recruitment/jobs",
        label: "Job Listings",
        icon: Briefcase,
        roles: ["admin"],
      },
      {
        href: "/recruitment/pipeline",
        label: "Pipeline",
        icon: Kanban,
        roles: ["admin", "manager"],
      },
      {
        href: "/recruitment/candidates",
        label: "Candidates",
        icon: UserSearch,
        roles: ["admin"],
      },
    ],
  },
  {
    label: "Documents",
    items: [
      {
        href: "/documents/templates",
        label: "Templates",
        icon: FileText,
        roles: ["admin"],
      },
      {
        href: "/documents/generate",
        label: "Generate",
        icon: FilePlus,
        roles: ["admin"],
      },
      {
        href: "/documents/log",
        label: "Document Log",
        icon: FileCheck,
        roles: ["admin"],
      },
    ],
  },
  {
    label: "Time & Leave",
    items: [
      {
        href: "/time/leave-requests",
        label: "Leave Requests",
        icon: CalendarOff,
        roles: ["admin", "manager"],
      },
      {
        href: "/time/calendar",
        label: "Calendar",
        icon: Calendar,
        roles: ["admin", "manager"],
      },
      {
        href: "/time/attendance",
        label: "Attendance",
        icon: Clock,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    label: "Performance",
    items: [
      {
        href: "/performance/probation",
        label: "Probation",
        icon: Timer,
        roles: ["admin", "manager"],
      },
      {
        href: "/performance/appraisals",
        label: "Appraisals",
        icon: Star,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        href: "/settings/company",
        label: "Company",
        icon: Settings,
        roles: ["admin"],
      },
      {
        href: "/settings/leave-types",
        label: "Leave Types",
        icon: SlidersHorizontal,
        roles: ["admin"],
      },
      {
        href: "/settings/roles",
        label: "Roles",
        icon: Shield,
        roles: ["admin"],
      },
      {
        href: "/settings/onboarding",
        label: "Onboarding",
        icon: UserPlus,
        roles: ["admin"],
      },
      {
        href: "/settings/departments",
        label: "Departments",
        icon: Building2,
        roles: ["admin"],
      },
      {
        href: "/settings/integrations",
        label: "Integrations",
        icon: Plug,
        roles: ["admin"],
      },
    ],
  },
];

function itemHref(item: LayoutNavItem, role: AppRole): string {
  if (role === "manager" && item.hrefManager) return item.hrefManager;
  return item.href;
}

function itemVisible(item: LayoutNavItem, role: AppRole): boolean {
  const allowed = item.roles ?? ALL.filter((r) => r !== "employee");
  return allowed.includes(role);
}

export function getLayoutNavForRole(role: AppRole): LayoutNavGroup[] {
  const normalized: AppRole =
    role === "admin" || role === "manager" || role === "employee"
      ? role
      : "admin";
  if (normalized === "employee") {
    return employeeNavGroups;
  }
  if (normalized === "manager") {
    return managerNavGroups;
  }
  return layoutNavGroups
    .map((g) => ({
      label: g.label,
      items: g.items
        .filter((i) => itemVisible(i, normalized))
        .map((i) => ({
          ...i,
          href: itemHref(i, normalized),
        })),
    }))
    .filter((g) => g.items.length > 0);
}

export function navItemIsActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  const exactOnly = ["/dashboard", "/manager/dashboard", "/me/dashboard"];
  if (exactOnly.includes(href)) return false;
  return pathname.startsWith(`${href}/`);
}
