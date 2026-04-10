import { commandItems } from "@/lib/command-items";
import { mockEmployees, mockJobs, mockTemplates } from "@/lib/mock-data";

export type SearchResultType = "page" | "employee" | "job" | "document";

export type SearchResultItem = {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle?: string;
  href: string;
};

export function buildSearchIndex(): SearchResultItem[] {
  const pages: SearchResultItem[] = commandItems.map((c) => ({
    id: `p-${c.id}`,
    type: "page",
    title: c.title,
    subtitle: c.subtitle,
    href: c.href,
  }));

  const employees: SearchResultItem[] = mockEmployees.map((e) => ({
    id: `e-${e.id}`,
    type: "employee",
    title: e.name,
    subtitle: `${e.jobTitle} · ${e.department}`,
    href: `/people/employees/${e.id}`,
  }));

  const jobs: SearchResultItem[] = mockJobs.map((j) => ({
    id: `j-${j.id}`,
    type: "job",
    title: j.title,
    subtitle: `${j.department} · ${j.location}`,
    href: `/recruitment/jobs/${j.id}/edit`,
  }));

  const docs: SearchResultItem[] = mockTemplates.map((t) => ({
    id: `d-${t.id}`,
    type: "document",
    title: t.name,
    subtitle: `Template · ${t.category}`,
    href: "/documents/templates",
  }));

  return [...pages, ...employees, ...jobs, ...docs];
}

export type SearchFilters = {
  types: Set<SearchResultType>;
  department: string;
};

const ALL_TYPES: SearchResultType[] = ["page", "employee", "job", "document"];

export function filterSearchResults(
  query: string,
  items: SearchResultItem[],
  filters: SearchFilters
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  let out = items;

  if (filters.types.size > 0 && filters.types.size < ALL_TYPES.length) {
    out = out.filter((i) => filters.types.has(i.type));
  }

  if (filters.department && filters.department !== "all") {
    out = out.filter((i) => {
      const sub = (i.subtitle ?? "").toLowerCase();
      return sub.includes(filters.department.toLowerCase());
    });
  }

  if (!q) return out;

  return out.filter((i) => {
    const hay = `${i.title} ${i.subtitle ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}
