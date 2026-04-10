export const mockEmployees = [
  {
    id: "1",
    name: "Alex Morgan",
    email: "alex@acme.test",
    department: "Engineering",
    jobTitle: "Senior Engineer",
    manager: "Jordan Lee",
    status: "active" as const,
    startDate: "2022-03-15",
    employmentType: "Full-time" as const,
  },
  {
    id: "2",
    name: "Sam Rivera",
    email: "sam@acme.test",
    department: "People",
    jobTitle: "HR Partner",
    manager: "Priya Shah",
    status: "active" as const,
    startDate: "2021-08-01",
    employmentType: "Full-time" as const,
  },
  {
    id: "3",
    name: "Casey Kim",
    email: "casey@acme.test",
    department: "Sales",
    jobTitle: "Account Executive",
    manager: "Alex Morgan",
    status: "active" as const,
    startDate: "2024-01-10",
    employmentType: "Full-time" as const,
  },
];

export const mockLeaveRequests = [
  {
    id: "l1",
    employee: "Alex Morgan",
    type: "Annual leave",
    start: "2026-04-14",
    end: "2026-04-18",
    status: "pending" as const,
    submitted: "2026-04-05T10:00:00",
  },
  {
    id: "l2",
    employee: "Sam Rivera",
    type: "Sick leave",
    start: "2026-04-02",
    end: "2026-04-03",
    status: "approved" as const,
    submitted: "2026-04-01T09:00:00",
  },
];

export const mockJobs = [
  {
    id: "j1",
    title: "Product Designer",
    department: "Design",
    location: "Dublin · Hybrid",
    employmentType: "Full-time",
    status: "published" as const,
    applicants: 12,
    posted: "2026-03-01",
  },
  {
    id: "j2",
    title: "Payroll Specialist",
    department: "Finance",
    location: "Remote",
    employmentType: "Full-time",
    status: "draft" as const,
    applicants: 0,
    posted: "2026-04-01",
  },
];

export const mockCandidates = [
  {
    id: "c1",
    name: "Jamie O'Brien",
    role: "Product Designer",
    jobId: "j1",
    stage: "Interview" as const,
    applied: "2026-03-28",
    tags: ["Referred"],
  },
  {
    id: "c2",
    name: "Riley Chen",
    role: "Product Designer",
    jobId: "j1",
    stage: "Screening" as const,
    applied: "2026-04-01",
    tags: [] as string[],
  },
  {
    id: "c3",
    name: "Morgan Blake",
    role: "Product Designer",
    jobId: "j1",
    stage: "Applied" as const,
    applied: "2026-04-06",
    tags: ["Remote only"],
  },
];

export const mockPipelineStages = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Hired",
  "Rejected",
] as const;

export type PipelineStage = (typeof mockPipelineStages)[number];

export const mockDocuments = [
  {
    id: "d1",
    name: "Employment contract — Alex Morgan",
    type: "Contract",
    signed: true,
  },
  { id: "d2", name: "NDA template v3", type: "Template", signed: false },
];

export const mockDocumentLog = [
  {
    id: "dl1",
    name: "Offer letter — Casey Kim",
    employee: "Casey Kim",
    template: "Offer Letter v2",
    generatedBy: "Sam Rivera",
    date: "2026-03-20",
    signatureStatus: "Signed" as const,
  },
  {
    id: "dl2",
    name: "Contract — Alex Morgan",
    employee: "Alex Morgan",
    template: "Employment Contract",
    generatedBy: "Sam Rivera",
    date: "2026-02-10",
    signatureStatus: "Signed" as const,
  },
  {
    id: "dl3",
    name: "Policy ack — Casey Kim",
    employee: "Casey Kim",
    template: "Handbook Ack",
    generatedBy: "System",
    date: "2026-04-02",
    signatureStatus: "Pending" as const,
  },
];

export const mockTemplates = [
  {
    id: "t1",
    name: "Employment Contract",
    category: "Contract",
    format: "DOCX",
    updated: "2026-03-01",
  },
  {
    id: "t2",
    name: "Mutual NDA",
    category: "NDA",
    format: "PDF",
    updated: "2026-01-15",
  },
  {
    id: "t3",
    name: "Offer Letter",
    category: "Offer Letter",
    format: "DOCX",
    updated: "2026-02-20",
  },
];

export const mockOnboardingTasks = [
  { id: "o1", title: "Personal details", assignee: "New hire", done: true },
  {
    id: "o2",
    title: "Policy acknowledgements",
    assignee: "New hire",
    done: true,
  },
  { id: "o3", title: "HR review", assignee: "Sam Rivera", done: false },
];

export const mockReviews = [
  {
    id: "r1",
    employee: "Casey Kim",
    cycle: "Q1 2026",
    score: 4.2,
    status: "In progress",
    type: "Appraisal" as const,
  },
  {
    id: "r2",
    employee: "Alex Morgan",
    cycle: "Annual 2025",
    score: 4.5,
    status: "Complete",
    type: "Appraisal" as const,
  },
];

export const mockProbationReviews = [
  {
    id: "p1",
    employee: "Casey Kim",
    startDate: "2024-01-10",
    length: "90 days",
    due: "2026-04-15",
    status: "Pending" as const,
  },
  {
    id: "p2",
    employee: "Riley Chen",
    startDate: "2026-03-01",
    length: "60 days",
    due: "2026-04-30",
    status: "In Progress" as const,
  },
];

export const mockDepartments = [
  { id: "de1", name: "Engineering", head: "Jordan Lee", count: 24 },
  { id: "de2", name: "People", head: "Priya Shah", count: 6 },
  { id: "de3", name: "Sales", head: "Alex Morgan", count: 18 },
  { id: "de4", name: "Design", head: "Sam Rivera", count: 8 },
];

export const mockApplications = mockCandidates.map((c) => ({
  id: `a-${c.id}`,
  candidate: c.name,
  job: c.role,
  jobId: c.jobId,
  stage: c.stage,
  applied: c.applied,
}));

export const mockAppraisalCycles = [
  {
    id: "ac1",
    name: "Q1 2026 Review",
    start: "2026-01-01",
    end: "2026-03-31",
    scope: "All employees",
    status: "Active",
  },
  {
    id: "ac2",
    name: "Annual 2025",
    start: "2025-11-01",
    end: "2025-12-15",
    scope: "All employees",
    status: "Closed",
  },
];

export const mockHeadcountByMonth = [
  { m: "May", n: 42 },
  { m: "Jun", n: 43 },
  { m: "Jul", n: 44 },
  { m: "Aug", n: 44 },
  { m: "Sep", n: 45 },
  { m: "Oct", n: 46 },
  { m: "Nov", n: 47 },
  { m: "Dec", n: 48 },
  { m: "Jan", n: 49 },
  { m: "Feb", n: 50 },
  { m: "Mar", n: 51 },
  { m: "Apr", n: 52 },
];

export const mockLeaveByType = [
  { type: "Annual", days: 42 },
  { type: "Sick", days: 11 },
  { type: "Parental", days: 0 },
  { type: "Unpaid", days: 3 },
];

export const mockFunnelCounts = {
  Applied: 48,
  Screening: 18,
  Interview: 9,
  Offer: 3,
  Hired: 2,
};

export const mockPendingAdminActions = [
  {
    id: "pa1",
    type: "leave",
    title: "Alex Morgan — annual leave Apr 14–18",
    submitted: "2026-04-05 10:12",
  },
  {
    id: "pa2",
    type: "doc",
    title: "Policy ack — Casey Kim awaiting signature",
    submitted: "2026-04-02 08:00",
  },
  {
    id: "pa3",
    type: "probation",
    title: "Casey Kim — 90-day probation review due",
    submitted: "2026-04-01 09:30",
  },
];

export const mockActivityFeed = [
  { id: "ev1", text: "Profile updated — Alex Morgan", time: "32m ago" },
  { id: "ev2", text: "Document signed — Casey Kim offer letter", time: "3h ago" },
  { id: "ev3", text: "New application — Product Designer", time: "5h ago" },
  { id: "ev4", text: "Onboarding checklist completed — Riley Chen", time: "1d ago" },
];

export const mockActiveOnboarding = [
  {
    id: "ob1",
    employee: "Riley Chen",
    startDate: "2026-03-01",
    workflow: "Default onboarding",
    progress: 72,
    overdue: 1,
  },
  {
    id: "ob2",
    employee: "Taylor Brooks",
    startDate: "2026-04-01",
    workflow: "Engineering onboarding",
    progress: 35,
    overdue: 0,
  },
];
