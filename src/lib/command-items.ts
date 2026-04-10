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
  ScrollText,
  Wand2,
  Plane,
  Timer,
  CalendarDays,
  ClipboardList,
  Target,
  Building,
  Palmtree,
  Shield,
  Plug,
  GitBranch,
  UserCircle,
  FolderOpen,
  LineChart,
  Globe,
  HelpCircle,
  Search,
} from "lucide-react";
import { flatNavItems } from "@/components/portal/nav-config";

export type CommandItem = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: LucideIcon;
  keywords?: string[];
};

const extra: CommandItem[] = [
  {
    id: "job-new",
    title: "Create job posting",
    subtitle: "Recruitment",
    href: "/recruitment/jobs/new",
    icon: Briefcase,
    keywords: ["hiring", "new job"],
  },
  {
    id: "emp-new",
    title: "Add employee",
    subtitle: "People",
    href: "/people/employees?add=1",
    icon: UserPlus,
    keywords: ["hire", "create employee"],
  },
  {
    id: "help",
    title: "Help center",
    subtitle: "Documentation",
    href: "/dashboard",
    icon: HelpCircle,
    keywords: ["docs", "guide"],
  },
  {
    id: "search-page",
    title: "Search",
    subtitle: "Full results & filters",
    href: "/search",
    icon: Search,
    keywords: ["find", "lookup", "filter"],
  },
];

const fromNav: CommandItem[] = flatNavItems.map((item) => ({
  id: item.href.replace(/\//g, "-"),
  title: item.label,
  subtitle: "Navigate",
  href: item.href,
  icon: item.icon,
  keywords: [item.label.toLowerCase()],
}));

export const commandItems: CommandItem[] = [...fromNav, ...extra];

export function filterCommandItems(query: string): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return commandItems;
  return commandItems.filter((item) => {
    const hay = [
      item.title,
      item.subtitle ?? "",
      ...(item.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}
