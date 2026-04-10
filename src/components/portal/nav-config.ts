import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  Network,
  Building2,
  UserPlus,
  Briefcase,
  Kanban,
  Inbox,
  FileStack,
  FileText,
  ScrollText,
  Wand2,
  Clock,
  CalendarDays,
  Timer,
  Target,
  ClipboardList,
  Building,
  Palmtree,
  Shield,
  Plug,
  GitBranch,
  UserCircle,
  Plane,
  FolderOpen,
  LineChart,
  Globe,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/** PRD §2.2 Admin sidebar + §2.3 Manager + §2.4 Employee + careers (§6) */
export const portalNavGroups: NavGroup[] = [
  {
    label: "Administration",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/people/employees", label: "All Employees", icon: Users },
      { href: "/people/departments", label: "Departments", icon: Building2 },
      { href: "/people/org-chart", label: "Org Chart", icon: Network },
      { href: "/people/onboarding", label: "Active Onboarding", icon: UserPlus },
    ],
  },
  {
    label: "Recruitment",
    items: [
      { href: "/recruitment/jobs", label: "Job Listings", icon: Briefcase },
      { href: "/recruitment/pipeline", label: "Candidate Pipeline", icon: Kanban },
      { href: "/recruitment/applications", label: "Applications", icon: Inbox },
    ],
  },
  {
    label: "Documents",
    items: [
      { href: "/documents/templates", label: "Template Library", icon: FileStack },
      { href: "/documents/generate", label: "Generate Document", icon: Wand2 },
      { href: "/documents/log", label: "Document Log", icon: ScrollText },
    ],
  },
  {
    label: "Time & Leave",
    items: [
      { href: "/time/leave-requests", label: "Leave Requests", icon: Plane },
      { href: "/time/attendance", label: "Attendance Logs", icon: Timer },
      { href: "/time/calendar", label: "Team Calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Performance",
    items: [
      { href: "/performance/probation", label: "Probation Reviews", icon: ClipboardList },
      { href: "/performance/appraisals", label: "Appraisal Cycles", icon: Target },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings/company", label: "Company Profile", icon: Building },
      { href: "/settings/leave-types", label: "Leave Types", icon: Palmtree },
      { href: "/settings/roles", label: "Roles & Permissions", icon: Shield },
      { href: "/settings/integrations", label: "Integrations", icon: Plug },
      { href: "/settings/onboarding", label: "Onboarding Workflows", icon: GitBranch },
    ],
  },
  {
    label: "Manager portal",
    items: [
      { href: "/manager/dashboard", label: "My Dashboard", icon: LayoutDashboard },
      { href: "/manager/team", label: "My Team", icon: Users },
      { href: "/manager/approvals", label: "Leave Approvals", icon: Clock },
    ],
  },
  {
    label: "Employee self-service",
    items: [
      { href: "/me/dashboard", label: "My Dashboard", icon: LayoutDashboard },
      { href: "/me/profile", label: "My Profile", icon: UserCircle },
      { href: "/me/leave", label: "Leave", icon: Plane },
      { href: "/me/calendar", label: "My Calendar", icon: CalendarDays },
      { href: "/me/documents", label: "My Documents", icon: FolderOpen },
      { href: "/me/performance", label: "My Performance", icon: LineChart },
      { href: "/onboarding", label: "My onboarding", icon: ClipboardList },
    ],
  },
  {
    label: "Candidate (external)",
    items: [
      { href: "/careers/apply/demo-job", label: "Apply (demo job)", icon: Globe },
    ],
  },
];

export function navItemMatches(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  const exactOnly = [
    "/dashboard",
    "/manager/dashboard",
    "/me/dashboard",
  ];
  if (exactOnly.includes(href)) return false;
  return pathname.startsWith(`${href}/`);
}

export const flatNavItems: NavItem[] = portalNavGroups.flatMap((g) => g.items);
